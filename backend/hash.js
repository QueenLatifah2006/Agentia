const bcrypt = require('bcrypt');

const plainPassword = 'djaboume2006'; // le mot de passe que tu veux hasher

bcrypt.hash(plainPassword, 12, (err, hash) => {
  if (err) {
    console.error('Erreur lors du hash :', err);
  } else {
    console.log('Mot de passe hashé :', hash);
  }
});