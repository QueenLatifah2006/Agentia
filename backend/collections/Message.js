const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  id_conver: String,
  sender: {
    type: String,
    enum: ['user','ai'],
    required: true
}, // "user" ou "ai"
  content: String,
  timestamp:{
    type:Number,
    default:() => Date.now()
  }
   
});

module.exports = mongoose.model('Message', messageSchema);
