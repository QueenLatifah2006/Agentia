// server/db.js
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root', // Remplacez par vos credentials
  password: '',
  database: 'memoire', // Le nom de votre base existante
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Vérification de la connexion
pool.getConnection()
  .then(connection => {
    console.log('Connecté à la base de données MySQL');
    connection.release();
  })
  .catch(err => {
    console.error('Erreur de connexion à la base:', err);
  });

module.exports = pool;