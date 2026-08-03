import {Routes, Route } from 'react-router-dom';
import Accueil from './acceuil';
import Guest from './guest';
import Login from './login';
import Home from './home';


function App() {
 
  return (
   
    <Routes>
      <Route path="/" element={<Accueil />} />
      <Route path="/guest" element={<Guest />} />
      <Route path="/login" element={<Login />} />
      <Route path="/home" element={<Home />} />
      
    </Routes>
    
  );
}

export default App;