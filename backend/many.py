from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
import asyncio
import json
import ollama
from langdetect import detect
import re
from docx import Document
import os
import fitz  # pymupdf
from typing import List, Any, Dict
import threading
from datetime import datetime
from werkzeug.utils import secure_filename
from langchain_core.messages import HumanMessage, SystemMessage, AIMessage
from pydantic import BaseModel
import requests
import httpx
import time
import paramiko

# [OPTIMISATION] Import de BM25 pour la recherche instantanée
from rank_bm25 import BM25Okapi

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_FOLDER = "memoires"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
ALLOWED_EXTENSIONS = {'pdf', 'docx', 'txt'}

# [OPTIMISATION] Structures globales pour la recherche rapide
documents_metadata = {} # Stocke les infos par fichier
all_chunks_data = []    # Liste plate de tous les chunks : [{'text': '...', 'source': '...'}]
bm25_index = None       # L'index de recherche
lock = threading.Lock()

class ChatHistoryItem(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    query: str
    history: List[ChatHistoryItem] = []

class LlamaLocalChat:
    def init(self, host=None, model_name="llama3.2:1b"):
    # Si on est dans Docker, on utilise 'ollama', sinon 'localhost'
        default_host = os.getenv("OLLAMA_HOST", "http://localhost:11434")
        self.host = f"{default_host}/api/chat" if host is None else host
        self.model_name = model_name
        
    async def chat(self, messages: List[Any], max_tokens=3000):
        formatted_messages = []
        for m in messages:
            role = "user" if m.type == "human" else "assistant" if m.type == "ai" else "system"
            formatted_messages.append({"role": role, "content": m.content})

        payload = {
            "model": self.model_name,
            "messages": formatted_messages,
            "stream": True,
            "options": {
                "temperature": 0.3, # [OPTIMISATION] Plus bas = plus rapide et direct
                "num_predict": max_tokens,
                "num_ctx": 4096     # Contexte fenêtre
            }
        }

        async with httpx.AsyncClient(timeout=None) as client:
            try:
                async with client.stream("POST", self.host, json=payload) as response:
                    response.raise_for_status()
                    async for line in response.aiter_lines():
                        if line:
                            try:
                                data = json.loads(line)
                                if data.get("done"): break
                                
                                chunk_content = data.get('message', {}).get('content', '')
                                if chunk_content:
                                    # [OPTIMISATION] Suppression du buffer. On envoie dès que dispo.
                                    # Cela donne l'impression d'une réponse instantanée.
                                    yield json.dumps({'content': chunk_content})

                            except Exception:
                                continue
            except Exception as e:
                yield json.dumps({'error': f"Erreur connexion Ollama: {str(e)}"})

model = LlamaLocalChat(model_name="llama3.2:1b")

# --- FONCTIONS UTILITAIRES ---

def split_text(text, max_length=512):
    """Découpe le texte en morceaux pour l'analyse"""
    words = text.split()
    current = []
    length = 0
    for word in words:
        if length + len(word) + 1 > max_length:
            yield ' '.join(current)
            current = [word]
            length = len(word)
        else:
            current.append(word)
            length += len(word) + 1
    if current:
        yield ' '.join(current)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

async def extract_text(file_path: str):
    try:
        if file_path.endswith('.pdf'):
            doc = fitz.open(file_path)
            return " ".join([page.get_text() for page in doc])
        elif file_path.endswith('.docx'):
            doc = Document(file_path)
            return " ".join([para.text for para in doc.paragraphs])
        elif file_path.endswith('.txt'):
            with open(file_path, 'r', encoding='utf-8') as f:
                return f.read()
    except Exception as e:
        print(f"Erreur lecture {file_path}: {e}")
    return ""

def extract_metadata(text, filename):
    metadata = {
        "auteur": "Inconnu",
        "encadreur": "Inconnu",
        "annee": datetime.now().year,
        "titre": os.path.splitext(filename)[0],
        "source": filename,
        "lien": f"http://localhost:5001/memoires/{filename}"
    }
    
    # Analyse rapide sur les 2000 premiers caractères uniquement pour gagner du temps
    head_text = text[:2000]
    lines = head_text.split('\n')

    for line in lines:
        clean_line = line.strip()
        if not clean_line: continue
        
        if re.search(r"(?i)(rédigé.*par|présenté.*par|par)\s", clean_line):
            parts = re.split(r"(?i)par", clean_line)
            if len(parts) > 1: metadata["auteur"] = parts[-1].strip()
        elif re.search(r"(?i)(encadr(eur|ant))", clean_line):
            match = re.split(r"[:\\-]", clean_line, 1)
            if len(match) > 1: metadata["encadreur"] = match[-1].strip()
        elif re.search(r"(?i)année", clean_line):
            match = re.search(r"(20\\d{2})", clean_line)
            if match: metadata["annee"] = match.group(1)
            
    return metadata

# --- COEUR DU MOTEUR DE RECHERCHE (BM25) ---

def rebuild_index():
    """Reconstruit l'index de recherche BM25 (très rapide)"""
    global bm25_index, all_chunks_data
    
    tokenized_corpus = [doc['text'].lower().split() for doc in all_chunks_data]
    if tokenized_corpus:
        bm25_index = BM25Okapi(tokenized_corpus)
    else:
        bm25_index = None
    print(f"Index reconstruit avec {len(all_chunks_data)} segments.")

async def index_documents():
    """Indexation initiale au démarrage"""
    global documents_metadata, all_chunks_data
    
    print("⏳ Indexation des documents...")
    temp_chunks = []
    
    files = [f for f in os.listdir(UPLOAD_FOLDER) if allowed_file(f)]
    
    for file_name in files:
        file_path = os.path.join(UPLOAD_FOLDER, file_name)
        text = await extract_text(file_path)
        
        # Stockage métadonnées
        metadata = extract_metadata(text, file_name)
        documents_metadata[file_name] = metadata
        
        # Découpage et stockage à plat pour BM25
        chunks = list(split_text(text))
        for chunk in chunks:
            temp_chunks.append({
                "text": chunk,
                "source": file_name
            })
            
    all_chunks_data = temp_chunks
    rebuild_index()

async def index_new_document(file_name: str):
    """Mise à jour incrémentale"""
    global all_chunks_data, documents_metadata
    
    file_path = os.path.join(UPLOAD_FOLDER, file_name)
    text = await extract_text(file_path)
    
    # Nettoyer les anciens chunks de ce fichier s'ils existent
    all_chunks_data = [c for c in all_chunks_data if c['source'] != file_name]
    
    metadata = extract_metadata(text, file_name)
    documents_metadata[file_name] = metadata
    
    chunks = list(split_text(text))
    for chunk in chunks:
        all_chunks_data.append({
            "text": chunk,
            "source": file_name
        })
    
    rebuild_index()

# [OPTIMISATION] Recherche ultra-rapide via BM25
async def fast_semantic_search(query: str, top_k: int = 3):
    if bm25_index is None or not all_chunks_data:
        return []
    
    tokenized_query = query.lower().split()
    # Récupère les N meilleurs scores
    # C'est instantané comparé à SequenceMatcher
    top_docs = bm25_index.get_top_n(tokenized_query, all_chunks_data, n=top_k)
    return top_docs

# --- ROUTES API ---
#--- HOSTINGER ---

def telecharger_memoires_depuis_hostinger():
    """Se connecte à Hostinger via SFTP et télécharge les fichiers manquants"""
    print("🔄 [SFTP] Connexion à Hostinger pour vérifier les documents...")
    
    # 1. Récupération des accès via les variables d'environnement Docker
    HOSTINGER_HOST = os.getenv("HOSTINGER_HOST")
    HOSTINGER_USER = os.getenv("HOSTINGER_USER")
    HOSTINGER_PWD = os.getenv("HOSTINGER_PWD")
    HOSTINGER_PORT = int(os.getenv("HOSTINGER_PORT"))
    
    # /!\ ATTENTION : Remplace ce chemin par le vrai chemin absolu de ton dossier sur Hostinger
    # Tu peux trouver ce chemin dans le gestionnaire de fichiers Hostinger (ex: /home/u123456789/domains/tonsite.com/public_html/memoires)
    REMOTE_FOLDER = f"/home/{HOSTINGER_USER}/public_html/archives/assets/memoires" 

    # Vérification de sécurité pour éviter de planter si les variables sont absentes
    if not all([HOSTINGER_HOST, HOSTINGER_USER, HOSTINGER_PWD]):
        print("⚠️ [SFTP] Erreur : Les variables d'environnement Hostinger ne sont pas configurées.")
        return

    try:
        # 2. Initialisation de la connexion SSH/SFTP
        transport = paramiko.Transport((HOSTINGER_HOST, HOSTINGER_PORT))
        transport.connect(username=HOSTINGER_USER, password=HOSTINGER_PWD)
        sftp = paramiko.SFTPClient.from_transport(transport)
        
        # 3. Lecture du dossier distant sur Hostinger
        try:
            remote_files = sftp.listdir(REMOTE_FOLDER)
        except IOError:
            print(f"❌ [SFTP] Le dossier distant '{REMOTE_FOLDER}' n'existe pas sur Hostinger.")
            sftp.close()
            transport.close()
            return
        
        # 4. Boucle de téléchargement différentiel
        compteur = 0
        for file_name in remote_files:
            if allowed_file(file_name):
                remote_path = os.path.join(REMOTE_FOLDER, file_name)
                local_path = os.path.join(UPLOAD_FOLDER, file_name)
                
                # On ne télécharge que si le fichier n'est pas déjà présent sur le VPS
                if not os.path.exists(local_path):
                    print(f"📥 [SFTP] Nouveau fichier détecté -> Téléchargement de : {file_name}")
                    sftp.get(remote_path, local_path)
                    compteur += 1
                    
        sftp.close()
        transport.close()
        print(f"✅ [SFTP] Synchronisation terminée. {compteur} nouveau(x) fichier(s) copié(s).")
        
    except Exception as e:
        print(f"❌ [SFTP] Erreur lors de la connexion à Hostinger : {e}")

# @app.on_event("startup")
# async def startup_event():
    #await index_documents()
    #print("✅ Serveur prêt et indexé !")

@app.on_event("startup")
async def startup_event():
    # Étape A : On rapatrie les fichiers depuis Hostinger
    telecharger_memoires_depuis_hostinger()
    
    # Étape B : Ton code d'origine s'exécute sur les fichiers désormais locaux
    await index_documents()
    print("✅ Serveur prêt et indexé !")

@app.post("/upload/")
async def upload_document(file: UploadFile):
    if not allowed_file(file.filename):
        raise HTTPException(status_code=400, detail="Fichier non supporté.")

    file_name = secure_filename(file.filename)
    file_path = os.path.join(UPLOAD_FOLDER, file_name)
    
    with open(file_path, "wb") as f:
        f.write(await file.read())

    with lock:
        await index_new_document(file_name)

    return {"message": "Fichier indexé", "filename": file_name}

@app.get("/memoires/{filename}")
async def get_document(filename: str):
    file_path = os.path.join(UPLOAD_FOLDER, filename)
    if os.path.isfile(file_path):
        return FileResponse(file_path)
    raise HTTPException(404, "Non trouvé")

import time # N'oubliez pas d'importer time en haut du fichier

@app.post("/chat_with_documents")
async def chat_with_documents(request: ChatRequest):
    async def event_stream():
        try:
            start_time = time.time()
            print(f"--- 1. Début requête: {start_time}")

            # 1. Recherche rapide (BM25) - On réduit top_k à 2 pour alléger le prompt
            relevant_chunks = await fast_semantic_search(request.query, top_k=2)
            search_time = time.time()
            print(f"--- 2. Recherche finie en: {search_time - start_time:.2f}s")
            
            context_text = ""
            sources_used = []
            seen_files = set()

            # Limite stricte: On ne prend que 1000 caractères de contexte max pour aller vite
            total_chars = 0
            for chunk in relevant_chunks:
                if total_chars > 1000: break # Optimisation radicale
                context_text += f"\n- {chunk['text']}"
                total_chars += len(chunk['text'])
                
                fname = chunk['source']
                if fname not in seen_files:
                    seen_files.add(fname)
                    meta = documents_metadata.get(fname, {})
                    sources_used.append(meta)

            yield f"data: {json.dumps({'sources': sources_used})}\n\n"

            # 2. Construction du Prompt (Allégé)
            system_instruction = "Tu es un assistant concis. Utilise le contexte pour répondre."
            messages = [SystemMessage(content=system_instruction)]
            
            if context_text:
                messages.append(SystemMessage(content=f"CONTEXTE COURT:\n{context_text}"))
            
            # OPTIMISATION MAJEURE : On ne garde que le TOUT DERNIER message de l'historique
            # Si l'historique est long, le temps de calcul explose.
            if request.history:
                last_msg = request.history[-1]
                if last_msg.role == 'user': messages.append(HumanMessage(content=last_msg.content))
                else: messages.append(AIMessage(content=last_msg.content))
            
            messages.append(HumanMessage(content=request.query))

            print(f"--- 3. Envoi à Ollama (Prompt prêt) à : {time.time() - start_time:.2f}s")

            # 3. Streaming
            first_token_received = False
            async for chunk_json in model.chat(messages):
                if not first_token_received:
                    print(f"--- 4. Premier mot reçu après : {time.time() - search_time:.2f}s (C'est le temps de calcul IA)")
                    first_token_received = True
                yield f"data: {chunk_json}\n\n"
            
            print(f"--- 5. Fin totale : {time.time() - start_time:.2f}s")
                
        except Exception as e:
            print(f"ERREUR CRITIQUE: {e}")
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")