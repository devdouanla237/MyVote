/**
 * DuplicateGuard.js : réaction à une tentative de double vote.
 *   - playAlertSound() : joue le fichier audio de la langue courante (fr / en)
 *   - lockElement(el)  : rend une zone totalement inerte (plus de clic, de saisie ni de focus clavier)
 *
 * Fichiers à fournir (Vite les copie et les renomme au build) :
 *   src/assets/sounds/already-voted.fr.mp3
 *   src/assets/sounds/already-voted.en.mp3
 * Pour ajouter une langue : un fichier de plus et une ligne dans SOUNDS.
 * Si le fichier est absent ou refusé par le navigateur, un double bip généré par code le remplace.
 */

// Les chemins doivent rester écrits en toutes lettres : c'est ce qui permet à Vite de les repérer
const SOUNDS = {
    fr: new URL("../../assets/sounds/already-voted.fr.mp3", import.meta.url).href,
    en: new URL("../../assets/sounds/already-voted.en.mp3", import.meta.url).href
};

const DEFAULT_LANG = "fr";

const audios = {};

let audioContext = null;

function playBeep() {

    try {

        const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;

        if (!Context) {
            return;
        }

        audioContext ??= new Context();

        // Le navigateur peut créer le contexte « suspendu » tant qu'il n'y a pas eu de geste
        audioContext.resume?.();

        [0, 0.28].forEach((delay, i) => {

            const start = audioContext.currentTime + delay;
            const oscillator = audioContext.createOscillator();
            const gain = audioContext.createGain();

            oscillator.type = "square";
            oscillator.frequency.value = i === 0 ? 440 : 330;

            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);

            oscillator.connect(gain).connect(audioContext.destination);
            oscillator.start(start);
            oscillator.stop(start + 0.26);
        });

    } catch {
        /* son indisponible : le message reste affiché */
    }
}


/** Joue le son de la langue affichée à cet instant (la langue peut changer en cours de page). */
export function playAlertSound() {

    const lang = Object.hasOwn(SOUNDS, document.documentElement.lang)
        ? document.documentElement.lang
        : DEFAULT_LANG;

    try {

        const audio = audios[lang] ??= new Audio(SOUNDS[lang]);

        audio.currentTime = 0;

        // Fichier introuvable, illisible ou lecture bloquée : on se rabat sur le bip
        audio.play().catch(playBeep);

    } catch {

        playBeep();
    }
}


/** Désactive tous les contrôles de la zone et la rend non interactive. */
export function lockElement(element) {

    if (!element) {
        return;
    }

    element.querySelectorAll("input, button, select, textarea").forEach(control => {
        control.disabled = true;
    });

    element.inert = true;                       // plus de clic, de focus ni de clavier
    element.setAttribute("aria-disabled", "true");
}