const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  nom: String,
  mail: { type: String, unique: true },
  mot_de_pass: String,
  reset_token: String,
  reset_token_expiry: Date
});

module.exports = mongoose.model('User', userSchema);
