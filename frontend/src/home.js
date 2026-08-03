import React, { useState, useEffect, useRef, useCallback} from "react";
import { useNavigate } from "react-router-dom";
import MarkdownFormatter from "./MarkdownMessage";
import DarkMode from "./DarkMode";
import "./css/bootstrap.min.css";
import "./style.css";
import "./font/bootstrap-icons.min.css";
import { useAuth } from "./auth";
import Monimage from "./images/robot.png";
import image from "./images/ressource.png";
import Monimages from "./images/chat.png";
import monimage from "./images/file.png";
import useLocalStorage from "@rehooks/local-storage";

function Home() {
  const [messages, setMessages] = useState([]);
  const [previewFile, setPreviewFile] = useState(null);
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [currentPage, setCurrentPage] = useState("chat");
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [conversations, setConversations] = useState([]);
  const messagesEndRef = useRef(null);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const fileInputRef = useRef(null);
  
   
  
    const handleFileChange = (event) => {
      const file = event.target.files[0];
      console.log("Fichier sélectionné :", file);
    };
  

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);

    try {
       
        // Récupérer la liste mise à jour
        const listResponse = await fetch("http://localhost:5001/documents/list");
        const listData = await listResponse.json();
        
        setUploadedFiles(listData.documents);
        setCurrentPage("discuss");
    } catch (error) {
        console.error("Upload Failed:", error);
    }
};
  const downloadMessage = (content) => {
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `message-${new Date().toISOString()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };
  useEffect(() => {
    if (user) {
      navigate("/home");
    }
  }, [user, navigate]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const loadDocuments = async () => {
        try {
            const response = await fetch("http://localhost:5001/documents/list");
            const data = await response.json();
            setUploadedFiles(data.documents);
        } catch (error) {
            console.error("Error loading documents:", error);
        }
    };
    loadDocuments();
}, []);

  const scrollToBottom = () => {
    if (!messagesEndRef.current) return;
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const [isDark, setIsDark] = useLocalStorage(false);

  const reloadConversationHistory = useCallback(async () => {
    if (!user) return;
    try {
      const response = await fetch("http://localhost:5000/api/history", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (!response.ok) throw new Error("Échec de la récupération de l'historique");
      const data = await response.json();
      setConversations(data.history || []);
    } catch (err) {
      console.error("Erreur lors du chargement de l'historique:", err);
    }
  }, [user]); // Cette fonction ne dépend que de 'user'

  // Charge l'historique une fois au démarrage si l'utilisateur est connecté
  useEffect(() => {
    if (user) {
      reloadConversationHistory();
    }
  }, [user, reloadConversationHistory]); // 3. METTRE À JOUR la dépendance ici

  // Hook d'auto-sauvegarde (debounce)
  useEffect(() => {
    if (!conversationId || messages.length === 0 || !user || isLoading) return;

    const handler = setTimeout(async () => {
      console.log(`Auto-sauvegarde pour la conversation: ${conversationId}`);
      const messagesToSave = messages.map(msg => ({
        role: msg.role,
        content: msg.content,
        id: msg.id
      }));

      await fetch("http://localhost:5000/api/save-history", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ messages: messagesToSave, id_conver: conversationId }),
      });
      // Recharger l'historique pour afficher le nouveau titre si nécessaire
      await reloadConversationHistory();
    }, 1500);

    return () => clearTimeout(handler);
  }, [messages, conversationId, user, isLoading, reloadConversationHistory]); // 3. METTRE À JOUR la dépendance ici

  // Gère la déconnexion
  const handleLogout = () => {
    logout();
    navigate("/guest");
  };

  // Crée une session de chat vierge
  const handleNewChat = () => {
    setMessages([]);
    setConversationId(null);
    setInput("");
    setCurrentPage("discuss");
  };

  // Charge les messages d'une conversation existante
  const loadConversation = async (conv) => {
    if (conv.id_conver === conversationId) return;

    try {
      setCurrentPage("discuss");
      setConversationId(conv.id_conver);
      setIsLoading(true);

      const res = await fetch(`http://localhost:5000/api/messages/${conv.id_conver}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (!res.ok) throw new Error(`Erreur serveur: ${res.status}`);
      
      const data = await res.json();
      const formattedMessages = data.messages.map(msg => ({
        role: msg.sender,
        content: msg.content,
        id: msg.timestamp || new Date(msg._id).getTime(),
      }));
      setMessages(formattedMessages);
    } catch (err) {
      console.error("Erreur de chargement des messages:", err);
      alert("Impossible de charger cette conversation.");
      handleNewChat();
    } finally {
      setIsLoading(false);
    }
  };
  
  // Supprime une conversation
  const handleDeleteConversation = async (id_conver_to_delete) => {
    try {
        await fetch(`http://localhost:5000/api/conversation/${id_conver_to_delete}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        setConversations(prev => prev.filter(c => c.id_conver !== id_conver_to_delete));
        if (conversationId === id_conver_to_delete) {
            handleNewChat();
        }
    } catch (err) {
        console.error("Erreur de suppression:", err);
        alert("Impossible de supprimer cette conversation.");
    }
  };

  // LA FONCTION LA PLUS IMPORTANTE : ENVOI DE MESSAGE
  // DANS home.js

const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    let currentConvId = conversationId;

    // Création conversation si inexistante
    if (!currentConvId) {
      try {
        const response = await fetch("http://localhost:5000/api/conversation", {
          method: "POST",
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });
        const data = await response.json();
        if (!data.success) throw new Error("La création de la conversation a échoué.");
        currentConvId = data.id_conver;
        setConversationId(currentConvId);
      } catch (error) {
        console.error("Erreur création conversation:", error);
        return;
      }
    }

    const userMessage = { role: "user", content: input, id: Date.now() };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    
    const localInput = input;
    setInput("");
    setIsLoading(true);

    // Préparation historique
    const historyForAI = updatedMessages.map(msg => ({
      role: msg.role === 'ai' ? 'assistant' : 'user',
      content: msg.content
    }));
    
    // Initialisation message IA vide
    const aiMessageId = Date.now() + 1;
    setMessages(prev => [...prev, { role: "ai", content: "", id: aiMessageId, sources: [] }]);

    try {
        const response = await fetch("http://localhost:5001/chat_with_documents", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: localInput, history: historyForAI.slice(0, -1) }),
        });

        if (!response.ok) throw new Error(`Erreur HTTP: ${response.status}`);
        
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            const chunk = decoder.decode(value, { stream: true });
            // [IMPORTANT] On splitte par double saut de ligne car le backend envoie "data: ...\n\n"
            const lines = chunk.split('\n\n');

            for (const line of lines) {
                const trimmedLine = line.trim();
                if (trimmedLine.startsWith('data: ')) {
                    try {
                        const jsonStr = trimmedLine.replace("data: ", "");
                        const data = JSON.parse(jsonStr);

                        // Gestion des sources (reçues en premier)
                        if (data.sources) {
                            setMessages(prev => prev.map(msg => 
                                msg.id === aiMessageId ? { ...msg, sources: data.sources } : msg
                            ));
                        }
                        // Gestion du texte (reçu mot par mot)
                        else if (data.content) {
                            setMessages(prev => prev.map(msg => 
                                msg.id === aiMessageId ? { ...msg, content: msg.content + data.content } : msg
                            ));
                        }
                    } catch(e) {
                        console.warn("Parsing JSON partiel ignoré");
                    }
                }
            }
        }
    } catch (error) {
        console.error(error);
        setMessages(prev => prev.map(msg => 
            msg.id === aiMessageId ? { ...msg, content: "Erreur de connexion avec le serveur." } : msg
        ));
    } finally {
        setIsLoading(false);
    }
  };

  const renderMainContent = () => {
    switch (currentPage) {
      case "home":
        return (
          <>
            <div className="welcome-message text-center mb-5">
              <h1 className="display-4 mb-3">Welcome to ThesisMind!</h1>
            </div>

            <div className="row row-cols-1 row-cols-md-3 g-4">
              <div className="col">
                <div className="card h-100">
                  <div className="card-body text-center">
                    <h5 className="card-title">Import a file</h5>
                    <p className="card-text">
                      Upload a file and engage in discussion
                    </p>
                    <img
                      src={monimage}
                      alt="Upload"
                      height="150"
                      className="my-3"
                    />
                    <button
                      className="btn btn-primary"
                      onClick={() => setCurrentPage("upload")}
                    >
                      <i className="bi bi-upload"></i> Upload
                    </button>
                  </div>
                </div>
              </div>

              <div className="col">
                <div className="card h-100">
                  <div className="card-body text-center">
                    <h5 className="card-title">Start a discussion</h5>
                    <p className="card-text">
                      Access documents and ask questions
                    </p>
                    <img
                      src={Monimages}
                      alt="Chat"
                      height="150"
                      className="my-3"
                    />
                    <button
                      className="btn btn-primary"
                      onClick={() => setCurrentPage("discuss")}
                    >
                      <i className="bi bi-chat-dots"></i> Start
                    </button>
                    
                  </div>
                </div>
              </div>

              <div className="col">
                <div className="card h-100">
                  <div className="card-body text-center">
                    <h5 className="card-title">Access resources</h5>
                    <p className="card-text">
                      Explore useful resources and guides
                    </p>
                    <img
                      src={image}
                      alt="Resources"
                      height="150"
                      className="my-3"
                    />
                    <button
                      className="btn btn-primary"
                      onClick={() => setCurrentPage("ressource")}
                    >
                      <i className="bi bi-folder"></i> Access
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        );

      case "upload":
        return (
          <>
            <div className="upload-container">
              <div className="upload-card">
                <h2 className="Upload">Upload a document</h2>
                <input
                  type="file"
                  id="file-upload"
                  onChange={handleFileUpload}
                  accept=".pdf,.docx,.txt"
                />
                <label htmlFor="file-upload" className="upload-label">
                  <i className="bi bi-cloud-upload"></i>
                  Click to select a file
                </label>
              </div>
            </div>
          </>
        );

      case "ressource":
    return (
        <div className="ressources-container">
            <div className="document-container">
                <h3>Documents disponibles</h3>
                
                <div className="document-list">
                    {uploadedFiles.map((file) => (
                        <div 
                            key={file.name} 
                            className="document-card"   
                           
                        >
                            <i className="bi bi-file-earmark-text"></i>
                            <div className="document-info">
                                <h4>{file.name}</h4>
                                <p>Taille: {(file.size / 1024).toFixed(2)} KB</p>
                                <p>Uploadé le: {new Date(file.upload_date).toLocaleDateString()}</p>
                                <hr/>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
      case "discuss":
        return (
          
          <>
           <div className="divide-bar"></div>
          <div className="chat-container">
            {previewFile && (
                    <div className="preview-overlay" onClick={() => setPreviewFile(null)}>
                      <div className="preview-content" onClick={(e) => e.stopPropagation()}>
                        <iframe
                          src={previewFile}
                          title="Preview PDF"
                          width="100%"
                          height="600px"
                          style={{ border: "none" }}
                        />
                        <button className="btn btn-danger mt-2" onClick={() => setPreviewFile(null)}>
                          Fermer la prévisualisation
                        </button>
                      </div>
                    </div>
    )}
            {messages.length === 0 || !conversationId ? (
              <div className="empty-state">
                <h1 id="explore">what would you like explore ?</h1>
                <div className="suggestions">
                  <div
                    className="suggestion-card"
                    onClick={() =>
                      setInput("Les types de conception")
                    }
                  >
                    <h3>Conception</h3>
                    <p>Les types de conception</p>
                  </div>
                  <div
                    className="suggestion-card"
                    onClick={() => setInput("les langages de programmation les plus utilisé")}
                  >
                    <h3>Langage de programmation</h3>
                    <p>les langages de programmation les plus utilisé</p>
                  </div>
                </div>
              </div>
              
            ) : (
              
              <div className="chat-messages">
                {messages.map((msg) => (
                  <div key={msg.id} className={`message ${msg.role}`}>
                    <div className="avatar">
                      {msg.role === "user"}
                    </div>
                    <div className="message-content">
                      {msg.role === "user" ? (
                        <p>{msg.content}</p>
                      ) : (
                        <>
                         <div className="branding">
                          <img src={Monimage} alt="DailyAI" height="50"/> 
                          <span>ThesisMind</span>
                        </div>
                         <div className="divider-bar"></div>
                          <div
                            className="content"
                            style={{ whiteSpace: "pre-wrap" }}
                          >
                            <div className="message-actions">
                              <button
                                className="action-btn"
                                id="down"
                                onClick={() =>
                                  navigator.clipboard.writeText(msg.content)
                                }
                              >
                                <i className="bi bi-clipboard"></i>
                              </button>
                              <button
                                className="action-btn"
                                id="down"
                                onClick={() => downloadMessage(msg.content)}
                              >
                                <i className="bi bi-download"></i> 
                              </button>
                             
                            </div>
                           <MarkdownFormatter content={msg.content}/>
                            {isLoading &&
                              msg.id === messages[messages.length - 1]?.id && (
                                 <div className="typing-indicator">
                                  <span ></span>
                                  <span ></span>
                                  <span ></span>
                                </div>
                              )}
                            
                             <div className="divider-bar"></div>
                              <div className="source-section">
  <strong>Références:</strong>
   {msg.sources?.map((s, index) => (
  <p key={index}>
    [{index+1}] {s.auteur}, {s.encadreur}, <em>{s.titre}</em>,{" "}
    <a href={s.lien} target="_blank" rel="nooper noreferrer" style={{ color: 'blue', textDecoration: 'underline' }}>
      {s.lien}
    </a>, {s.annee}.
  </p>
))}
</div>
                          </div>
                        </>
                      )}
                      
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}

            <div className="message-input-container">
              <form onSubmit={sendMessage} className="message-form">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Poser une question..."
                  className="message-input"
                />
                 <div>
                <button   type="file" className="surch">
                  <i class="bi bi-paperclip"></i>
                </button>
                 <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />
      </div>

                <button type="submit" className="send-btn" disabled={isLoading}>
                  <i className="bi bi-arrow-up-circle-fill"></i>
                </button>
              </form>
            </div>
          </div>
        </>
        );
      default:
        return (
          <>
            <div className="welcome-message text-center mb-5">
              <h1 className="display-4 mb-3">Welcome to ThesisMind!</h1>
             
            </div>

            <div className="row row-cols-1 row-cols-md-3 g-4">
              <div className="col">
                <div className="card h-100">
                  <div className="card-body text-center">
                    <h5 className="card-title">Importe a file</h5>
                    <p className="card-text">
                      Upload a file and engage in discussion
                    </p>
                    <img
                      src={monimage}
                      alt="Upload"
                      height="150"
                      className="my-3"
                    />
                    <button
                      className="btn btn-primary"
                      onClick={() => setCurrentPage("upload")}
                    >
                      <i className="bi bi-arrow-bar-up"></i> Upload
                    </button>
                  </div>
                </div>
              </div>

              <div className="col">
                <div className="card h-100">
                  <div className="card-body text-center">
                    <h5 className="card-title">Start a discussion</h5>
                    <p className="card-text">
                      Access documents and ask questions
                    </p>
                    <img
                      src={Monimages}
                      alt="Chat"
                      height="150"
                      className="my-3"
                    />
                    <button
                      className="btn btn-primary"
                      onClick={() => setCurrentPage("discuss")}
                    >
                      <i className="bi bi-chat-dots"></i> Start
                    </button>
                  </div>
                </div>
              </div>

              <div className="col">
                <div className="card h-100">
                  <div className="card-body text-center">
                    <h5 className="card-title">Access resources</h5>
                    <p className="card-text">
                      Explore useful resources and guides
                    </p>
                    <img
                      src={image}
                      alt="Resources"
                      height="150"
                      className="my-3"
                    />
                    <button
                      className="btn btn-primary"
                      onClick={() => setCurrentPage("ressource")}
                    >
                      <i className="bi bi-folder"></i> Access
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        );
    }
  };

  return (
    <div
      className="container-fluid vh-100 d-flex flex-column"
      data-theme={isDark ? "dark" : "light"}
    >
      <div className="row flex-grow-1">
        <nav className="col-2 sidebar py-3 d-flex flex-column">
          <div className="sidebar-header d-flex flex-column">
            <button className="navbar-brand d-flex align-items-center">
              <img src={Monimage} alt="Logo" height="50" className="me-2" />
              <span className="fw-bold">ThesisMind</span>
              
            </button>
          </div>
          <div className="sidebar-content">
            <form className="d-flex flex-grow-1">
              <input
                className="form-control me-2"
                type="search"
                placeholder="Search..."
                aria-label="Rechercher"
              />
              <button className="btn btn-outline-primary" type="submit">
                <i class="bi bi-search"></i>
              </button>
            </form>

            <div className="d-flex flex-column mb-2">
              <button
                className="btn btn-secondary"
                onClick={() => setCurrentPage("home")}
              >
                <i className="bi bi-house"></i>Home
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => setCurrentPage("discuss")}
              >
                <i class="bi bi-chat"></i>Discussion{" "}
              </button>
              <button className="btn btn-secondary mb-3" onClick={handleNewChat}>
              <i className="bi bi-plus"></i> NewChat
            </button>
            <div className="chat-history-list">
              <h6 className="fw-bold mb-3">History</h6>
              {conversations.map((conv) => (
                <div
                  key={conv.id_conver}
                  className={`chat-history-item ${conv.id_conver === conversationId ? 'active' : ''}`}
                  onClick={() => loadConversation(conv)}
                >
                  <span className="chat-title">{conv.titre || "Nouvelle conversation"}</span>
                  <button
                    className="btn-close"
                    onClick={(e) => {
                      e.stopPropagation(); // Empêche le déclenchement de loadConversation
                      handleDeleteConversation(conv.id_conver);
                    }}
                  />
                </div>
              ))}
            </div>
            </div>
          </div>

          <div className="sidebar-footer mt-auto">
            {
              user && (
                <div className="d-flex align-items-center gap-2  rounded p-2 mb-3">
                  <button className="lettre">
                    {user.mail.charAt(0).toUpperCase()}
                  </button>
                  <span className="fw-bold">
                    {user.mail}
                  </span>
                </div>
              )
            }
           <button className="btn btn-secondary btn-sm" onClick={handleLogout}>
              Disconnect
            </button>
          </div>
        </nav>

        <main className="col-10 py-3">
          <DarkMode isChecked={isDark} handleChange={() => setIsDark(!isDark)} />

          {renderMainContent()}
        </main>
      </div>
    </div>
  );
}

export default Home;
