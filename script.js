document.addEventListener("DOMContentLoaded", () => {
    const pianoEl = document.getElementById("piano");
    const chordInput = document.getElementById("chord-input");
    const previewBtn = document.getElementById("preview-btn");
    const errorMsg = document.getElementById("error-msg");
    const chordInfo = document.getElementById("chord-info");
    const waveformSelect = document.getElementById("waveform-select");
    const filterInput = document.getElementById("filter-cutoff");
    const filterVal = document.getElementById("val-filter");

    const OCTAVES = 3;
    const START_OCTAVE = 3;

    // Keys configuration (starting from C)
    const notesInOctave = [
        { name: "C", type: "white" },
        { name: "C#", type: "black" },
        { name: "D", type: "white" },
        { name: "D#", type: "black" },
        { name: "E", type: "white" },
        { name: "F", type: "white" },
        { name: "F#", type: "black" },
        { name: "G", type: "white" },
        { name: "G#", type: "black" },
        { name: "A", type: "white" },
        { name: "A#", type: "black" },
        { name: "B", type: "white" }
    ];

    // Generate the piano keys
    function createPiano() {
        for (let i = 0; i < OCTAVES; i++) {
            const currentOctave = START_OCTAVE + i;

            notesInOctave.forEach(noteData => {
                const key = document.createElement("div");
                key.classList.add("key", noteData.type);

                // Set data-note so we can target it later
                const noteName = `${noteData.name}${currentOctave}`;
                key.setAttribute("data-note", noteName);
                key.setAttribute("data-midi", Tonal.Note.midi(noteName));

                // Allow manual play on click
                key.addEventListener("mousedown", () => {
                    playTone([noteName]);
                    key.classList.add("active");
                    updateDetectedChord();
                });

                key.addEventListener("mouseup", () => {
                    key.classList.remove("active");
                    updateDetectedChord();
                });

                key.addEventListener("mouseleave", () => {
                    key.classList.remove("active");
                    updateDetectedChord();
                });

                pianoEl.appendChild(key);
            });
        }
    }

    createPiano();

    // Setup Tone.js PolySynth with softer settings and a limiter to prevent clipping
    const limiter = new Tone.Limiter(-6).toDestination();
    const filter = new Tone.Filter(800, "lowpass").connect(limiter);

    const synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "sine" }, // Smoother waveform
        envelope: { attack: 0.1, decay: 0.3, sustain: 0.3, release: 2 }, // Longer attack, lower sustain
        volume: -15 // Lower overall volume significantly
    }).connect(filter);

    // ADSR DOM Elements
    const attackInput = document.getElementById("adsr-attack");
    const decayInput = document.getElementById("adsr-decay");
    const sustainInput = document.getElementById("adsr-sustain");
    const releaseInput = document.getElementById("adsr-release");

    const attackVal = document.getElementById("val-attack");
    const decayVal = document.getElementById("val-decay");
    const sustainVal = document.getElementById("val-sustain");
    const releaseVal = document.getElementById("val-release");

    // Waveform Event Listener
    waveformSelect.addEventListener("change", (e) => {
        synth.set({ oscillator: { type: e.target.value } });
    });

    // Filter Event Listener
    filterInput.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        filterVal.textContent = val + " Hz";
        filter.frequency.rampTo(val, 0.1); // Smooth transition
    });

    // ADSR Event Listeners
    attackInput.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        attackVal.textContent = val.toFixed(2) + "s";
        synth.set({ envelope: { attack: val } });
    });

    decayInput.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        decayVal.textContent = val.toFixed(2) + "s";
        synth.set({ envelope: { decay: val } });
    });

    sustainInput.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        sustainVal.textContent = val.toFixed(2);
        synth.set({ envelope: { sustain: val } });
    });

    releaseInput.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        releaseVal.textContent = val.toFixed(1) + "s";
        synth.set({ envelope: { release: val } });
    });

    function clearHighlight() {
        document.querySelectorAll(".key").forEach(key => key.classList.remove("active"));
    }

    function highlightNotes(notes) {
        let firstNoteElement = null;

        notes.forEach(note => {
            const midi = Tonal.Note.midi(note);
            if (!midi) return;

            // Look up by exact midi match instead of string matching
            // This easily dodges the Gb vs F# problem
            const keyEl = document.querySelector(`[data-midi="${midi}"]`);

            if (keyEl) {
                keyEl.classList.add("active");
                if (!firstNoteElement) firstNoteElement = keyEl;
            }
        });

        // Scroll vaguely to first note
        if (firstNoteElement) {
            firstNoteElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
    }

    function updateDetectedChord() {
        const activeKeys = document.querySelectorAll(".key.active");
        if (activeKeys.length === 0) {
            chordInfo.textContent = "";
            return;
        }

        const activeNotes = Array.from(activeKeys).map(key => key.getAttribute("data-note"));

        // Use Tonal's pitchClass method to cleanly extract letter names
        const pitchClasses = activeNotes.map(note => Tonal.Note.pitchClass(note));

        // Remove duplicates if the user plays the same note in multiple octaves
        const uniquePitches = [...new Set(pitchClasses)];

        // Tonal's detect method returns an array of possible chord names like "CM" or "FM7"
        // We'll run a map to replace the capital "M" with a more readable "maj"
        const detectedChords = Tonal.Chord.detect(uniquePitches).map(name => {
            return name.replace(/M/, "maj");
        });

        if (detectedChords.length > 0) {
            chordInfo.textContent = `Detected: ${detectedChords.join(' or ')} | Notes: ${uniquePitches.join(' - ')}`;
        } else {
            chordInfo.textContent = `Notes: ${uniquePitches.join(' - ')}`;
        }
    }

    async function playTone(notes) {
        await Tone.start(); // Required by browsers before playing audio
        synth.triggerAttackRelease(notes, "1.5n");
    }

    function handlePreview() {
        clearHighlight();
        errorMsg.textContent = "";
        chordInfo.textContent = "";

        const input = chordInput.value.trim();
        if (!input) return;

        // Tonal.js parse chord
        const chord = Tonal.Chord.get(input);

        if (chord.empty) {
            errorMsg.textContent = "Invalid chord name. Try something like 'Cmaj9' or 'F#m7b5'.";
            return;
        }

        // Tonal logic: chord.notes returns just pitch classes like ["C", "E", "G"]
        // We need to map them to specific octaves to play on synth and visualizer
        let currentOctave = START_OCTAVE + 1; // Play generally around 4th octave

        let previousMidi = -1;
        const playedNotes = chord.notes.map((noteName) => {
            // Let's increment octave if next note is lower than previous in pitch class
            // A rudimentary way to arrange chord notes sequentially upwards
            let tempNote = `${noteName}${currentOctave}`;
            let midiValue = Tonal.Note.midi(tempNote);

            if (midiValue < previousMidi) {
                currentOctave++;
                tempNote = `${noteName}${currentOctave}`;
                midiValue = Tonal.Note.midi(tempNote);
            }
            previousMidi = midiValue;
            return tempNote;
        });

        // Update display to show the notes
        chordInfo.textContent = `Notes: ${chord.notes.join(' - ')}`;

        highlightNotes(playedNotes);
        playTone(playedNotes);
    }

    previewBtn.addEventListener("click", handlePreview);

    chordInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            handlePreview();
        }
    });

    // QWERTY Keyboard Mapping (Q = C4, Numbers = Sharps)
    const qwertyMap = {
        'q': 'C4', '2': 'C#4', 'w': 'D4', '3': 'D#4', 'e': 'E4',
        'r': 'F4', '5': 'F#4', 't': 'G4', '6': 'G#4', 'y': 'A4',
        '7': 'A#4', 'u': 'B4', 'i': 'C5', '9': 'C#5', 'o': 'D5',
        '0': 'D#5', 'p': 'E5', '[': 'F5'
    };

    const activeQwertyKeys = new Set();

    window.addEventListener("keydown", async (e) => {
        // Prevent playing if the user is typing in a text box
        if (e.target.tagName.toLowerCase() === 'input') return;

        const key = e.key.toLowerCase();
        if (qwertyMap[key] && !activeQwertyKeys.has(key)) {
            activeQwertyKeys.add(key);
            const note = qwertyMap[key];

            await Tone.start();
            synth.triggerAttack(note);

            const midi = Tonal.Note.midi(note);
            const keyEl = document.querySelector(`[data-midi="${midi}"]`);
            if (keyEl) keyEl.classList.add("active");

            updateDetectedChord();
        }
    });

    window.addEventListener("keyup", (e) => {
        const key = e.key.toLowerCase();
        if (qwertyMap[key]) {
            activeQwertyKeys.delete(key);
            const note = qwertyMap[key];

            synth.triggerRelease(note);

            const midi = Tonal.Note.midi(note);
            const keyEl = document.querySelector(`[data-midi="${midi}"]`);
            if (keyEl) keyEl.classList.remove("active");

            updateDetectedChord();
        }
    });
});
