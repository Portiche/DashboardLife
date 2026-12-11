# Life & Execution Cockpit

Application web personnelle de pilotage quotidien conçue pour être remplie en moins de 3 minutes chaque soir, synchronisée en temps réel entre ordinateur et iPhone, et 100 % gratuite à héberger (Next.js + Supabase Free + Vercel Hobby).

## Fonctionnalités

- **A. Bandeau « Cap & Compte à rebours »** : phase active configurable (*Phase 1 : Transition & Clôture*, *Phase 2 : Préparation & Épargne*, *Phase 3 : Départ & Charbon*), compteur **J-X** cliquable, et **Sas anti-impulsion (48h)** bloquant la validation/abandon d'une décision impulsive pendant 48 heures réelles.
- **B. Tracker Financier & Épargne** : jauge de paliers modifiables (`3 000 €`, `6 000 €`, `20 000 €`), saisie rapide des entrées/sorties, taux d'épargne du mois en cours et courbe hebdomadaire (Recharts).
- **C. Cockpit « Énergie, Corps & Discipline »** : check-in sommeil/coucher/énergie, graphique croisé Moral vs Sommeil (21 jours), habitudes quotidiennes avec compteur de streaks + habitudes personnalisables, et heatmap annuelle (52 semaines).
- **D. Tracker « Projets & Exécution »** : règle quotidienne **1-1-1** (*Action Cash*, *Bloc Projet* avec minuteur intégré 25/45/60 min, *Livrable « Fait > Parfait »*) et gestion de projets limitée visuellement à **2 projets actifs** en focus.
- **E. Journal de Bord & Radar Mental** : 3 curseurs (Moral, Clarté mentale, Stress), 3 questions Oui/Non d'alignement, note du soir et export instantané en **Markdown** (copie + téléchargement `.md`).
- **F. Vue « Bilan Hebdo »** : synthèse automatique sur 7 jours (variation d'épargne, moyennes moral/sommeil, taux de réussite des habitudes) et champ **« 1 ajustement pour la semaine prochaine »**.
- **Données Test & Secours JSON** : bouton **« Charger des données test »** / **« Effacer toutes les données »** et export/import `.json` dans les Paramètres.

---

## 1. Démarrage local rapide

```bash
npm install
npm run dev
```

Ouvrez [http://localhost:3000](http://localhost:3000).  
Sans variables d'environnement Supabase, l'application démarre immédiatement en **Mode Local** (persistance dans le navigateur + export/import JSON).

---

## 2. Connecter Supabase gratuitement (0 €) pour la synchro iPhone + Desktop

1. Créez un compte gratuit sur [supabase.com](https://supabase.com) puis cliquez sur **New Project**.
2. Dans la barre latérale de votre projet Supabase, ouvrez **SQL Editor** → **New query**.
3. Copiez-collez tout le contenu du fichier `supabase/schema.sql` et cliquez sur **Run**.
   - Cela crée les 6 tables (`cockpit_settings`, `impulse_decisions`, `finance_transactions`, `daily_logs`, `projects`, `weekly_reviews`), active la sécurité **Row Level Security (RLS)** par utilisateur et active **Supabase Realtime**.
4. Dans **Project Settings → API**, copiez :
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. Dupliquez `.env.example` en `.env.local` et renseignez ces deux valeurs :

```env
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre-cle-anon-publique
```

6. Redémarrez `npm run dev`, cliquez sur **Connecter Cloud** en haut à droite, puis créez votre accès personnel (onglet *Créer compte* ou *Lien magique*). Connectez-vous ensuite avec le même compte sur votre iPhone : toutes les modifications sont persistées et synchronisées en direct.

> **Astuce Supabase Auth** : Si vous souhaitez vous connecter sans confirmation par email en usage solo, vous pouvez désactiver *Confirm email* dans Supabase → *Authentication → Providers → Email*.

---

## 3. Déployer sur Vercel gratuitement (0 €)

1. Poussez ce dépôt sur GitHub (dépôt privé recommandé).
2. Connectez-vous sur [vercel.com](https://vercel.com) (plan **Hobby** gratuit) → **Add New Project** → sélectionnez votre dépôt.
3. Dans **Environment Variables**, ajoutez :
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Cliquez sur **Deploy**.
5. Dans Supabase → **Authentication → URL Configuration**, ajoutez votre URL Vercel (`https://votre-app.vercel.app`) dans **Site URL** et **Redirect URLs** (utile pour les liens magiques).

---

## 4. Ajouter sur l'écran d'accueil d'un iPhone (PWA plein écran)

1. Ouvrez votre URL Vercel dans **Safari** sur iPhone.
2. Touchez le bouton **Partager** (icône carré avec flèche vers le haut).
3. Choisissez **Sur l'écran d'accueil**.
4. Validez : l'application se lance en plein écran sans barre d'adresse Safari, avec barre de navigation tactile en bas.
