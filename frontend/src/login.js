import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./styles.css";
import './css/bootstrap.min.css';
import './font/bootstrap-icons.min.css';

function Login() {
    const [formData, setFormData] = useState({
        nom: '',
        mail: '',
        mot_de_pass: ''
    });
    const [error, setError] = useState('');
    const navigate = useNavigate();
    const [showForgotPassword, setShowForgotPassword] = useState(false);
    const [forgotEmail, setForgotEmail] = useState('');
    // Ajoutez cette fonction
const handleForgotPassword = async (e) => {
    e.preventDefault();
    try {
        const response = await fetch('http://localhost:5000/api/forgot-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mail: forgotEmail })
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Erreur inconnue');
        
        alert('Un email de réinitialisation a été envoyé!');
        setShowForgotPassword(false);
    } catch (err) {
        setError(err.message);
    }
};



    // Gestion des changements de formulaire
    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    // Soumission du formulaire (login ou register)
    const handleSubmit = async (e, isLogin) => {
        e.preventDefault();
        setError('');

        try {
            const endpoint = isLogin ? '/api/login' : '/api/register';
            
            const response = await fetch(`http://localhost:5000${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.message || 'Erreur de connexion');
            }

            // Stockage du token et des infos utilisateur
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            
            navigate('/home');
        } catch (err) {
            setError(err.message);
        }
    };

    // Votre fonction SwitchContent originale
    function SwitchContent() {
        const content = document.getElementById('content');
        const registerBtn = document.getElementById('register');
        const loginBtn = document.getElementById('login');
        
        registerBtn.addEventListener('click', () => {
            content.classList.add("active");
        });
        loginBtn.addEventListener('click', () => {
            content.classList.remove("active");
        });
    }

    return (
        <div className="login-page-container">
        <main id="col" className="col-10 py-3">
            <div className="content justify-content-center align-items-center d-flex shadow-lg" id="content">
                {/* Register Form */}
                <div className="col-md-6 d-flex justify-content-center">
                    <form onSubmit={(e) => handleSubmit(e, false)}>
                        <div className="header-text mb-4">
                            <h1>Create Account</h1>
                        </div>
                        {error && <div className="alert alert-danger">{error}</div>}
                        <div className="input-group mb-3">
                            <input 
                                type="text" 
                                name="nom"
                                placeholder="Name" 
                                className="form-control form-control-lg bg-light fs-6"
                                onChange={handleChange}
                                value={formData.nom}
                            />
                        </div>
                        <div className="input-group mb-3">
                            <input 
                                type="email" 
                                name="mail"
                                placeholder="Email" 
                                className="form-control form-control-lg bg-light fs-6"
                                onChange={handleChange}
                                value={formData.mail}
                            />
                        </div>
                        <div className="input-group mb-3">
                            <input 
                                type="password" 
                                name="mot_de_pass"
                                placeholder="Password" 
                                className="form-control form-control-lg bg-light fs-6"
                                onChange={handleChange}
                                value={formData.mot_de_pass}
                            />
                        </div>
                        <div className="input-group mb-3 justify-content-center">
                            <button type="submit" className="btn border-white text-white w-50 fs-6">
                                Register
                            </button>
                        </div>
                    </form>
                </div>

                {/* Login Form */}
                <div className="col-md-6 right-box">
                    <form onSubmit={(e) => handleSubmit(e, true)}>
                        <div className="header-text mb-4">
                            <h1>Sign In</h1>
                        </div>
                        {error && <div className="alert alert-danger">{error}</div>}
                        <div className="input-group mb-3">
                            <input 
                                type="email" 
                                name="mail"
                                placeholder="Email" 
                                className="form-control form-control-lg bg-light fs-6"
                                onChange={handleChange}
                                value={formData.mail}
                            />
                        </div>
                        <div className="input-group mb-3">
                            <input 
                                type="password" 
                                name="mot_de_pass"
                                placeholder="Password" 
                                className="form-control form-control-lg bg-light fs-6"
                                onChange={handleChange}
                                value={formData.mot_de_pass}
                            />
                        </div>
                        <div className="input-group mb-5 d-flex justify-content-between">
                            <div className="form-check">
                                <input type="checkbox" className="form-check-input" />
                                <label htmlFor="formcheck" className="form-check-label text-secondary">
                                    <small>Remember me</small>
                                </label>
                            </div>
                            <div className="forfot">
                                <small><button type="button"  id="lien" onClick={() => setShowForgotPassword(true)}>Forgot password?</button></small>
                            </div>
                        </div>
                        <div className="input-group mb-3 justify-content-center">
                            <button type="submit" className="btn border-white text-white w-50 fs-6">
                                Login
                            </button>
                        </div>
                    </form>
                </div>

                {/* Switch Panel (votre code original préservé) */}
                <div className="switch-content">
                    <div className="switch">
                        <div className="switch-panel switch-left">
                            <h1>Hello, Again</h1>
                            <p>We are happy to see you back</p>
                            <button className="hidden btn border-white text-white w-50 fs-6" id="login" onClick={SwitchContent}>
                                Login
                            </button>
                        </div>
                        <div className="switch-panel switch-right">
                            <h1 className="wel">Welcome</h1>
                            <p>join Our Unique Platform, Explore a new Experience</p>
                            <button className="hidden btn border-white text-white w-50 fs-6" id="register" onClick={SwitchContent}>
                                Register
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            {showForgotPassword && (
    <div className="modal-overlay">
        <div className="modal-content">
            <h3>Réinitialiser le mot de passe</h3>
            <form onSubmit={handleForgotPassword}>
                <input
                    type="email"
                    className="verif"
                    placeholder="Votre email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                />
                <div className="modal-buttons">
                    <button className="sub" type="submit">Envoyer</button>
                    <button className="ann" type="button" onClick={() => setShowForgotPassword(false)}>
                        Annuler
                    </button>
                </div>
            </form>
        </div>
    </div>
)}
        </main>
        </div>
        
    );
}

export default Login;