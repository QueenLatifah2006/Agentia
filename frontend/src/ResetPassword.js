import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';

function ResetPassword() {
    const [searchParams] = useSearchParams();
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const navigate = useNavigate();

    const token = searchParams.get('token');
    const id_user = searchParams.get('id');

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const response = await fetch('http://localhost:5000/api/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, id_user, newPassword: password })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.error);
            
            setSuccess(true);
            setTimeout(() => navigate('/login'), 2000);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="reset-password-container">
            {success ? (
                <div className="alert alert-success">
                    Mot de passe mis à jour avec succès! Redirection...
                </div>
            ) : (
                <form onSubmit={handleSubmit}>
                    <h2>Réinitialiser votre mot de passe</h2>
                    {error && <div className="alert alert-danger">{error}</div>}
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Nouveau mot de passe"
                        required
                    />
                    <button type="submit">Valider</button>
                </form>
            )}
        </div>
    );
}

export default ResetPassword;