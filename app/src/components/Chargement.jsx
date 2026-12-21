// Attente dans une page, avec le même style que l'écran de démarrage (index.html)
export default function Chargement({ children }) {
  return (
    <div className="chargement chargement--page" role="status">
      <img src="/votons_symbole.svg" alt="" width="56" height="56" />
      <span className="chargement-barre" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
