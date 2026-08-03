import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5001', // URL de base de votre API
  timeout: 10000, // Timeout de 10 secondes
  headers: {
    'Content-Type': 'application/json', // Header obligatoire
  }
});

// Intercepteur pour les requêtes
api.interceptors.request.use(config => {
  console.log('Envoi de la requête:', config);
  return config;
}, error => {
  return Promise.reject(error);
});

// Intercepteur pour les réponses
api.interceptors.response.use(response => {
  console.log('Réponse reçue:', response);
  return response;
}, error => {
  console.error('Erreur API:', error.response || error);
  return Promise.reject(error);
});

export default api;