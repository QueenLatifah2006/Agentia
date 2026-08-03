import React, { useState, useEffect, useRef } from "react";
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

function Guest() {
  const [messages, setMessages] = useState([]);
  const [previewFile, setPreviewFile] = useState(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [currentPage, setCurrentPage] = useState("chat");
  const [showConfirm, setShowConfirm] = useState(false);
  const [playDeleteAnimation, setPlayDeleteAnimation] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const [uploadedFiles, setUploadedFiles] = useState([]);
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

  const SendClick = () => {
    navigate("/login");
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

 

  const scrollToBottom = () => {
    if (!messagesEndRef.current) return;
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };
 const openPdf = (filename) => {
  const fileUrl = `http://localhost:5001/memoires/${encodeURIComponent(filename)}`;
  setPreviewFile(fileUrl); // met à jour l'état pour afficher l'iframe
};

  const [isDark, setIsDark] = useLocalStorage(false);

 // DANS guest.js

const sendMessage = async (e) => {
  e.preventDefault();
  if (!input.trim() || isLoading) return;

  const userMessage = { role: "user", content: input, id: Date.now() };
  
  // Préparation historique
  const historyToSend = messages.map(msg => ({
      role: msg.role === 'ai' ? 'assistant' : 'user',
      content: msg.content
  }));
  historyToSend.push({ role: 'user', content: input });

  setMessages((prev) => [...prev, userMessage]);
  const localInput = input; // Copie locale pour la requête
  setInput("");
  setIsLoading(true);

  const aiMessageId = Date.now() + 1;
  const aiMessage = { role: "ai", content: "", id: aiMessageId, sources: [] };
  setMessages(prev => [...prev, aiMessage]);

  try {
    const response = await fetch("http://localhost:5001/chat_with_documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: localInput,
        history: historyToSend.slice(0, -1) // On enlève le dernier message ajouté manuellement juste avant
      }),
    });

    if (!response.ok) throw new Error(`Erreur HTTP: ${response.status}`);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      // [IMPORTANT] Split par double saut de ligne pour correspondre au backend optimisé
      const lines = chunk.split("\n\n");

      for (const line of lines) {
        const trimmedLine = line.trim();
        if (trimmedLine.startsWith("data: ")) {
          try {
            const jsonStr = trimmedLine.replace("data: ", "");
            const data = JSON.parse(jsonStr);

            if (data.sources) {
               setMessages(prev => prev.map(msg =>
                  msg.id === aiMessageId ? { ...msg, sources: Array.isArray(data.sources) ? data.sources : [] } : msg
               ));
            }
            else if (data.content) {
               setMessages(prev => prev.map(msg =>
                  msg.id === aiMessageId ? { ...msg, content: msg.content + data.content } : msg
               ));
            }
          } catch (error) {
            // On ignore les fragments JSON incomplets (ils seront complétés au prochain tour)
          }
        }
      }
    }
  } catch (error) {
    setMessages(prev => prev.map(msg =>
        msg.id === aiMessageId ? { ...msg, content: "Erreur : " + error.message } : msg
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
                    <h5 className="card-title">import a file</h5>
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

      case "upload":
        return (
          <>
            <div className="upload-container">
              <div className="upload-card">
                <h2 id="Upload" >Upload a document</h2>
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
                            onClick={() => openPdf(file.name)}
                           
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
            {messages.length === 0 ? (
              <div className="empty-state">
                <h1 id="explore">What would you like to explore ?</h1>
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
  <strong id="ref">Références:</strong>
  {msg.sources?.map((s, index) => (
  <p key={index}>
    [{index+1}] {s.auteur}, {s.encadreur}, <em>{s.titre}</em>,{" "}
    <a href={s.lien} target="_blank" rel="nooper noreferrer" style={{ color: ' rgb(94, 143, 216)', textDecoration: 'underline', fontStyle:'italic',fontSize:'11px' }}>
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
                
                <button type="file" className="surch">
                  <i class="bi bi-paperclip"></i>
                </button>
         

                <button type="submit" className="send-btn" disabled={isLoading}>
                  <i className="bi bi-arrow-up-circle-fill"></i>
                </button>
              </form>
            </div>
          </div>
        </>);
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
                    <h5 className="card-title">Access  resources</h5>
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
            </div>
          </div>


          <div className="sidebar-footer mt-auto">
            <button className="btn btn-secondary btn-sm" onClick={SendClick}>
              SignUp
            </button>
            <button className="btn btn-secondary btn-sm" onClick={SendClick}>
              Login
            </button>
          </div>
        </nav>

        <main className="col-10 py-3">
          <div className="d-flex align-items-center gap-3 mb-3">
            <DarkMode isChecked={isDark} handleChange={() => setIsDark(!isDark)} />
            <button className="btn btn-outline-danger btn-sm" title="Supprimer le chat" onClick={() => setShowConfirm(true)}>
              <i className="bi bi-trash3"></i>  
            </button>
           
          </div>
          
          {renderMainContent()}
        </main>
      </div>
          {showConfirm && (
  <div className="delete-confirm-overlay" onClick={() => setShowConfirm(false)}>
    <div className="delete-confirm-box" onClick={(e) => e.stopPropagation()}>
      <p>Voulez-vous vraiment supprimer tout le chat ?</p>
      <div className="d-flex justify-content-end gap-2">
        <button
          className="btn btn-secondary"
          onClick={() => setShowConfirm(false)}
        >
          Annuler
        </button>
        <button
          className="btn btn-danger"
          onClick={() => {
            setShowConfirm(false);
            setPlayDeleteAnimation(true);
            setTimeout(() => {
              setMessages([]); // suppression du chat
              setPlayDeleteAnimation(false);
            }, 1500); // durée de l'animation
          }}
        >
          OK
        </button>
      </div>
    </div>
  </div>
)}

{playDeleteAnimation && (
  <div className="delete-animation">
    <div className="paper"></div>
    <div className="bin-lid"></div>
    <div className="bin"></div>
  </div>
)}
    </div>
  );
}

export default Guest;
