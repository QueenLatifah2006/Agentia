// server/controller.js
const pool = require('./db');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { google } = require('googleapis');
const path = require('path');
const uploadDir = path.join(__dirname, 'uploads');

// Assurez-vous que le dossier existe
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Ajoutez la fonction getDriveClient (exemple basique)
const getDriveClient = async () => {
  const auth = new google.auth.GoogleAuth({
    keyFile: 'drive-doc-2025-2e0ede0291a3.json', // À configurer
    scopes: ['https://www.googleapis.com/auth/drive']
  });
  return google.drive({ version: 'v3', auth });
};
// Configuration directe dans le fichier (pour développement seulement)
const config = {
  JWT_SECRET: '1z2y3x4w5v6u7g8h9i10j11k12l13m14n15o16p17q18r19s20p', // Exemple: 'A1b2C3d4E5f6G7h8!@#$%^&*()_+'
  DB_CONFIG: {
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'memoire'
  }
};
const PARCOURS_VALIDES = ['GLO', 'RT', 'IAB', 'ABB', 'GEL', 'GMP', 'GEN', 'GTE', 'MEB', 'MIP'];

// Fonctions utilitaires
const cleanUpFiles = (files) => {
  if (files?.length) {
    files.forEach(file => {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    });
  }
};

const uploadToDrive = async (file, driveClient) => {
  try {
    // Vérification complète du fichier
    if (!file || !file.tempFilePath) {
      throw new Error('Fichier invalide: chemin temporaire manquant');
    }

    const filePath = path.normalize(file.tempFilePath);
    
    if (!fs.existsSync(filePath)) {
      throw new Error(`Fichier temporaire introuvable: ${filePath}`);
    }

    const fileStats = fs.statSync(filePath);
    if (fileStats.size === 0) {
      throw new Error('Fichier temporaire vide');
    }

    const fileMetadata = {
      name: `${uuidv4()}_${file.name}`,
      parents: ['1sp6R3eYcsop6VUHpstI_MbdzffZRnROI']
    };

    const media = {
      mimeType: file.mimetype,
      body: fs.createReadStream(filePath)
    };

    console.log(`Début upload vers Drive: ${file.name}`);
    const response = await driveClient.files.create({
      resource: fileMetadata,
      media,
      fields: 'id, name, webViewLink, mimeType'
    });

    // Nettoyage systématique
    fs.unlinkSync(filePath);
    console.log(`Upload réussi: ${response.data.name}`);
    return response.data;

  } catch (error) {
    console.error('Erreur uploadToDrive:', error);
    if (file?.tempFilePath) {
      try {
        fs.unlinkSync(file.tempFilePath);
      } catch (cleanError) {
        console.error('Échec nettoyage:', cleanError);
      }
    }
    throw error;
  }
};

const AuthController = {
  login: async (req, res) => {
    try {
      const { email, password } = req.body;
      
      // Validation renforcée
      if (!email || !password) {
        return res.status(400).json({ 
          success: false,
          message: 'Email et mot de passe requis' 
        });
      }

      // Récupération utilisateur avec vérification du champ mot_de_passe
      const [users] = await pool.query(
        'SELECT id, nom, email, mot_de_pass, role FROM inscrire WHERE email = ?', 
        [email]
      );
      
      if (users.length === 0) {
        return res.status(401).json({ 
          success: false,
          message: 'Identifiants incorrects' 
        });
      }
      
      const user = users[0];
      
      // Vérification cruciale que le mot de passe haché existe
      if (!user.mot_de_pass) {
        console.error('Aucun mot de passe trouvé pour l\'utilisateur:', user.email);
        return res.status(500).json({
          success: false,
          message: 'Erreur de configuration du compte'
        });
      }

      // Comparaison sécurisée
      const isMatch = await bcrypt.compare(password, user.mot_de_pass);
      if (!isMatch) {
        return res.status(401).json({ 
          success: false,
          message: 'Identifiants incorrects' 
        });
      }
      
      // Génération du token JWT
      const token = jwt.sign(
        { 
          id: user.id, 
          email: user.email,
          role: user.role 
        },
        config.JWT_SECRET,
        { expiresIn: '24h' }
      );
      
      // Réponse standardisée
      res.json({
        success: true,
        token,
        user: {
          id: user.id,
          name: user.nom,
          email: user.email,
          role: user.role
        }
      });
      
    } catch (error) {
      console.error('Erreur connexion:', error);
      res.status(500).json({ 
        success: false,
        message: 'Erreur serveur',
        error: error.message // Affiche le message d'erreur en développement
      });
    }
  },

  register: async (req, res) => {
    try {
      const { name, email, password } = req.body;
      
      // Validation renforcée
      if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ 
          success: false,
          message: 'Tous les champs doivent être des chaînes de caractères' 
        });
      }

      // Vérification de l'email
      const [existing] = await pool.query(
        'SELECT id FROM inscrire WHERE email = ? LIMIT 1',
        [email]
      );
      
      if (existing.length > 0) {
        return res.status(409).json({ 
          success: false,
          message: 'Cet email est déjà utilisé' 
        });
      }

      // Hachage sécurisé du mot de passe
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(password, saltRounds);
      
      // Création de l'utilisateur
      const [result] = await pool.query(
        'INSERT INTO inscrire (nom, email, mot_de_pass, role) VALUES (?, ?, ?, "Users")',
        [name, email, hashedPassword]
      );
      
      // Vérification de la création
      if (!result.insertId) {
        throw new Error('Échec de la création de l\'utilisateur');
      }

      // Réponse standardisée
      res.status(201).json({ 
        success: true,
        message: 'Inscription réussie',
        user: {
          id: result.insertId,
          name,
          email,
          role: 'Users'
        }
      });
      
    } catch (error) {
      console.error('Erreur inscription:', error);
      res.status(500).json({ 
        success: false,
        message: 'Erreur serveur',
        error: error.message
      });
    }
  },

  verifyToken: async (req, res) => {
    try {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];

      if (!token) {
        return res.status(401).json({ 
          success: false,
          message: 'Token non fourni' 
        });
      }

      // Vérification du token
      const decoded = jwt.verify(token, config.JWT_SECRET);
      
      // Vérification de l'utilisateur
      const [users] = await pool.query(
        'SELECT id, nom, email, role FROM inscrire WHERE id = ? LIMIT 1',
        [decoded.id]
      );
      
      if (users.length === 0) {
        return res.status(401).json({ 
          success: false,
          message: 'Utilisateur introuvable' 
        });
      }

      res.json({ 
        success: true,
        user: users[0] 
      });
      
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({ 
          success: false,
          message: 'Token expiré' 
        });
      }
      if (error.name === 'JsonWebTokenError') {
        return res.status(401).json({ 
          success: false,
          message: 'Token invalide' 
        });
      }
      console.error('Erreur vérification token:', error);
      res.status(500).json({ 
        success: false,
        message: 'Erreur serveur',
        error: error.message
      });
    }
  },
//formulaire

submitDeposit: async (req, res) => {
  try {
    const { nom, prenom, matricule, parcours, theme_de_memoire, date_depot } = req.body;
    let files = [];

    // Gestion des fichiers
    if (req.files?.depot_de_memoire) {
      files = Array.isArray(req.files.depot_de_memoire) 
        ? req.files.depot_de_memoire 
        : [req.files.depot_de_memoire];
    }

    // Validation
    if (!nom || !prenom || !matricule || !parcours || !theme_de_memoire || !date_depot) {
      return res.status(400).json({ success: false, message: 'Tous les champs sont obligatoires' });
    }

    if (files.length === 0) {
      return res.status(400).json({ success: false, message: 'Veuillez sélectionner un fichier' });
    }

    // Upload vers Drive
    const driveClient = await getDriveClient();
    const driveLinks = await Promise.all(
      files.map(file => uploadToDrive(file, driveClient))
    );

    // Insertion en base
    const [result] = await pool.execute(
      `INSERT INTO depot_memoire 
       (nom, prenom, matricule, parcours, theme_de_memoire, date_depot, depot_de_memoire) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nom, prenom, matricule, parcours, theme_de_memoire, date_depot, JSON.stringify(driveLinks)]
    );

    // Réponse finale
    return res.status(201).json({
      success: true,
      message: 'Dépôt réussi',
      data: {
        id: result.insertId,
        driveLinks: driveLinks.map(link => ({ id: link.id, url: link.webViewLink })) // Simplification
      }
    });

  } catch (error) {
    console.error('Erreur finale:', error);
    cleanUpFiles(files);
    return res.status(500).json({ 
      success: false, 
      message: error.message || 'Erreur lors du dépôt' 
    });
  }
}
};

module.exports = AuthController;