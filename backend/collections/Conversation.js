const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  id_user: String,
  id_conver: String,
  start_time: Date,
  titre: String
});

module.exports = mongoose.model('Conversation', conversationSchema);
