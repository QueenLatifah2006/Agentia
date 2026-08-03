// ✅ server.js (backend complet avec MongoDB et routes conversation/message)
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const User = require('./collections/User');
const Message = require('./collections/Message');
const Conversation = require('./collections/Conversation');

const app = express();
const PORT = process.env.PORT;
const JWT_SECRET = process.env.JWT_SECRET;

app.use(cors());
app.use(bodyParser.json());

// Connexion MongoDB
mongoose.connect(process.env.MONGODB_URI, {
}).then(() => {
  console.log("✅ Connexion à MongoDB réussie !");
}).catch((err) => {
  console.error("❌ Erreur de connexion à MongoDB :", err);
});

// ✅ Middleware d'authentification (JWT)
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.sendStatus(401);

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
}

// ✅ Enregistrement utilisateur
app.post('/api/register', async (req, res) => {
  const { nom, mail, mot_de_pass } = req.body;
  try {
    const userExist = await User.findOne({ mail });
    if (userExist) return res.status(409).json({ message: 'Ce mail existe déjà !' });

    const hashedPassword = await bcrypt.hash(mot_de_pass, 10);
    const newUser = new User({ nom, mail, mot_de_pass: hashedPassword });
    await newUser.save();

    res.status(200).json({ message: 'Utilisateur enregistré avec succès' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
});

// ✅ Connexion utilisateur
app.post('/api/login', async (req, res) => {
  console.log('requete login recue avec body :', req.body);
  const { mail, mot_de_pass } = req.body;
  try {
    const user = await User.findOne({ mail });
    if (!user) return res.status(401).json({ message: 'Utilisateur introuvable' });

    const valid = await bcrypt.compare(mot_de_pass, user.mot_de_pass);
    if (!valid) return res.status(401).json({ message: 'Mot de passe incorrect' });

    const token = jwt.sign({ id: user._id, mail: user.mail }, JWT_SECRET,{ expiresIn: '30d' });
    res.status(200).json({ message: 'Connexion réussie', user, token });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
});

// ✅ Nouvelle conversation
app.post('/api/conversation', authenticateToken, async (req, res) => {
  try {
    const newConvo = new Conversation({
      id_user: req.user.id, // L'ID vient du token sécurisé
      id_conver: uuidv4(),
      start_time: new Date(),
      titre: 'Nouvelle conversation', // Titre par défaut qui sera mis à jour
    });
    await newConvo.save();
    res.status(201).json({ success: true, id_conver: newConvo.id_conver });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ✅ Enregistrer les messages (avec mise à jour du titre)
app.post('/api/save-history', authenticateToken, async (req, res) => {
  const { messages, id_conver } = req.body;
  const userIdFromToken = req.user.id;

  try {
    // SÉCURITÉ : Vérifier que la conversation appartient bien à l'utilisateur connecté
    const convo = await Conversation.findOne({ id_conver: id_conver, id_user: userIdFromToken });
    if (!convo) {
      return res.status(403).json({ success: false, message: "Accès non autorisé à cette conversation." });
    }

    // Sauvegarde des messages (méthode de remplacement)
    await Message.deleteMany({ id_conver: id_conver });
    const messageDocs = messages.map(m => ({
      id_conver: id_conver,
      sender: m.role,
      content: m.content,
      timestamp: m.id || Date.now() // Utiliser l'ID du frontend comme timestamp
    }));
    await Message.insertMany(messageDocs);

    // MISE À JOUR DU TITRE : Si c'est le titre par défaut, on le change
    if (convo.titre === 'Nouvelle conversation' && messages.length > 0) {
      const firstUserMessage = messages.find(m => m.role === 'user');
      if (firstUserMessage && firstUserMessage.content) {
        convo.titre = firstUserMessage.content.substring(0, 50); // Tronquer pour la lisibilité
        await convo.save();
      }
    }

    res.status(200).json({ success: true, id_conver: convo.id_conver, newTitle: convo.titre });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ✅ Récupérer l'historique des conversations de l'utilisateur
app.get('/api/history', authenticateToken, async (req, res) => {
  try {
    // La recherche se base sur l'ID de l'utilisateur stocké dans le token
    const history = await Conversation.find({ id_user: req.user.id }).sort({ start_time: -1 });
    res.json({ history });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ✅ Obtenir les messages d'une conversation spécifique
app.get('/api/messages/:id_conver', authenticateToken, async (req, res) => {
  const { id_conver } = req.params;
  const userIdFromToken = req.user.id;

  try {
    // SÉCURITÉ : Vérifier que l'utilisateur a le droit d'accéder à cette conversation
    const convo = await Conversation.findOne({ id_conver: id_conver, id_user: userIdFromToken });
    if (!convo) {
      return res.status(403).json({ messages: [], message: "Accès non autorisé." });
    }

    // Si l'accès est autorisé, on récupère les messages
    const messages = await Message.find({ id_conver: id_conver }).sort({ timestamp: 1 });
    res.json({ messages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ✅ Supprimer une conversation
app.delete('/api/conversation/:id_conver', authenticateToken, async (req, res) => {
    const { id_conver } = req.params;
    const userIdFromToken = req.user.id;
  try {
    // SÉCURITÉ : On ne supprime que si la conversation appartient à l'utilisateur
    const result = await Conversation.deleteOne({ id_conver: id_conver, id_user: userIdFromToken });
    
    if (result.deletedCount === 0) {
        return res.status(403).json({ success: false, message: "Accès non autorisé ou conversation déjà supprimée." });
    }

    // Supprimer aussi les messages associés
    await Message.deleteMany({ id_conver: id_conver });
    res.status(200).json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
// ✅ Mot de passe oublié
app.post('/api/forgot-password', async (req, res) => {
  const { mail } = req.body;
  try {
    const user = await User.findOne({ mail });
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable' });

    const token = crypto.randomBytes(20).toString('hex');
    user.reset_token = token;
    user.reset_token_expiry = Date.now() + 3600000;
    await user.save();

    res.status(200).json({ message: 'Token généré', token });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
});

app.post('/api/reset-password', async (req, res) => {
  const { token, newPassword } = req.body;
  try {
    const user = await User.findOne({ reset_token: token, reset_token_expiry: { $gt: Date.now() } });
    if (!user) return res.status(400).json({ message: 'Token invalide ou expiré' });

    user.mot_de_pass = await bcrypt.hash(newPassword, 10);
    user.reset_token = undefined;
    user.reset_token_expiry = undefined;
    await user.save();

    res.status(200).json({ message: 'Mot de passe mis à jour' });
  } catch (err) {
    res.status(500).json({ message: 'Erreur serveur', error: err.message });
  }
});

// ✅ Lancer le serveur
app.listen(PORT, () => {
  console.log(`Serveur Node.js démarré sur http://localhost:${PORT}`);
});
