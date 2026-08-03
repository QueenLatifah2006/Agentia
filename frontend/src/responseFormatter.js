export function formatResponse(responseText) {
  // Modèle de sections obligatoires
  const sections = {
    "Problématique": "1. **Problématique**",
    "Objectifs": "2. **Objectifs**",
    "Éléments de réponse": "3. **Éléments de réponse**",
    "Conclusion": "4. **Conclusion**",
    "Sources utilisées": "5. **Sources utilisées**"
  };

  const formattedSections = {};

  // Initialiser les sections avec des placeholders
  Object.keys(sections).forEach((key) => {
    formattedSections[key] = `${sections[key]}\n\n[Contenu non fourni]\n`;
  });

  // Diviser la réponse en lignes
  const lines = responseText.split("\n");
  let currentSection = null;

  // Parcourir les lignes pour identifier les sections et leur contenu
  lines.forEach((line) => {
    Object.keys(sections).forEach((key) => {
      if (line.startsWith(sections[key])) {
        currentSection = key;
      }
    });

    if (currentSection && !line.startsWith(sections[currentSection])) {
      formattedSections[currentSection] += `${line}\n`;
    }
  });

  // Reconstruire la réponse formatée
  return Object.values(formattedSections).join("\n\n");
}