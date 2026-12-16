/**
 * DuplicateGuard.js
 * Gestion des alertes sonores en cas de tentative de double vote.
 */

// Chemins des fichiers audio
const SOUNDS = {
    fr: new URL("../../assets/sounds/already-voted.fr.mp3", import.meta.url).href,
    en: new URL("../../assets/sounds/already-voted.en.mp3", import.meta.url).href
};

const DEFAULT_LANG = "fr";

// Stockage des objets audio
const audios = {};

// Contexte audio partagé
let audioContext = null;

console.log("Son français :", SOUNDS.fr);
console.log("Son anglais :", SOUNDS.en);
/**
 * Initialise et déverrouille le contexte audio.
 * À appeler lors d'une interaction utilisateur.
 */
async function unlockAudio() {

    try {

        const Context = globalThis.AudioContext ??
                        globalThis.webkitAudioContext;

        if (!Context) {
            console.warn("AudioContext non disponible.");
            return;
        }

        audioContext ??= new Context();

        if (audioContext.state === "suspended") {
            await audioContext.resume();
        }

    } catch (error) {

        console.error("Impossible d'initialiser le contexte audio :", error);
    }
}


/**
 * Génère un double bip sonore avec Web Audio API.
 */
async function playBeep() {

    try {

        await unlockAudio();

        if (!audioContext || audioContext.state !== "running") {
            console.warn("Le contexte audio n'est pas actif.");
            return;
        }

        [0, 0.28].forEach((delay, index) => {

            const start = audioContext.currentTime + delay;

            const oscillator = audioContext.createOscillator();
            const gain = audioContext.createGain();

            oscillator.type = "square";

            oscillator.frequency.value =
                index === 0 ? 440 : 330;

            gain.gain.setValueAtTime(0.0001, start);

            gain.gain.exponentialRampToValueAtTime(
                0.18,
                start + 0.02
            );

            gain.gain.exponentialRampToValueAtTime(
                0.0001,
                start + 0.24
            );

            oscillator.connect(gain);
            gain.connect(audioContext.destination);

            oscillator.start(start);
            oscillator.stop(start + 0.26);

        });

    } catch (error) {

        console.error("Erreur pendant la génération du bip :", error);
    }
}


/**
 * Détermine la langue actuellement utilisée.
 */
function getCurrentLanguage() {

    const lang = document.documentElement.lang
        ?.toLowerCase()
        .split("-")[0];

    return Object.hasOwn(SOUNDS, lang)
        ? lang
        : DEFAULT_LANG;
}


/**
 * Joue le son correspondant à la langue courante.
 */
export async function playAlertSound() {

    const lang = getCurrentLanguage();

    try {

        // Récupérer ou créer l'objet audio
        const audio = audios[lang] ??= new Audio(SOUNDS[lang]);

        // Recommencer depuis le début
        audio.pause();
        audio.currentTime = 0;

        // Essayer de jouer le fichier MP3
        await audio.play();

        console.log("Alerte sonore jouée :", lang);

    } catch (error) {

        console.warn(
            "Lecture MP3 impossible. Utilisation du double bip.",
            error
        );

        // Solution de secours
        await playBeep();
    }
}


/**
 * Désactive tous les contrôles d'une zone HTML.
 */
export function lockElement(element) {

    if (!element) {
        return;
    }

    element.querySelectorAll(
        "input, button, select, textarea"
    ).forEach(control => {

        control.disabled = true;

    });

    element.inert = true;

    element.setAttribute("aria-disabled", "true");
}


// Déverrouiller l'audio lors de la première interaction utilisateur.
if (typeof document !== "undefined") {

    document.addEventListener(
        "pointerdown",
        unlockAudio,
        { once: true }
    );

    document.addEventListener(
        "keydown",
        unlockAudio,
        { once: true }
    );

}
