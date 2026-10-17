document.addEventListener("DOMContentLoaded", () => {
    const pianoEl = document.getElementById("piano");
    const pianoContainer = document.querySelector(".piano-container");
    const chordRootSelect = document.getElementById("chord-root");
    const chordTypeSelect = document.getElementById("chord-type");
    const chordBassSelect = document.getElementById("chord-bass");
    const previewBtn = document.getElementById("preview-btn");
    const errorMsg = document.getElementById("error-msg");
    const chordInfo = document.getElementById("chord-info");
    const instrumentSelect = document.getElementById("instrument-select");
    const samplerStatusEl = document.getElementById("sampler-status");
    const midiDot = document.getElementById("midi-dot");
    const midiStatusText = document.getElementById("midi-status-text");
    const midiPill = document.getElementById("midi-pill");

    const waveformSelect = document.getElementById("waveform-select");
    const filterInput = document.getElementById("filter-cutoff");
    const filterVal = document.getElementById("val-filter");

    // 5-Octave standard keyboard (C2 to C7 = 61 keys)
    const OCTAVES = 5;
    const START_OCTAVE = 2;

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

    // Master Limiter to prevent any digital distortion
    const limiter = new Tone.Limiter(-4).toDestination();

    // 1. Acoustic Grand Piano Sampler (Salamander Grand Piano)
    let pianoLoaded = false;
    let currentInstrument = "piano";

    const pianoSampler = new Tone.Sampler({
        urls: {
            A0: "A0.mp3",
            C1: "C1.mp3",
            "D#1": "Ds1.mp3",
            "F#1": "Fs1.mp3",
            A1: "A1.mp3",
            C2: "C2.mp3",
            "D#2": "Ds2.mp3",
            "F#2": "Fs2.mp3",
            A2: "A2.mp3",
            C3: "C3.mp3",
            "D#3": "Ds3.mp3",
            "F#3": "Fs3.mp3",
            A3: "A3.mp3",
            C4: "C4.mp3",
            "D#4": "Ds4.mp3",
            "F#4": "Fs4.mp3",
            A4: "A4.mp3",
            C5: "C5.mp3",
            "D#5": "Ds5.mp3",
            "F#5": "Fs5.mp3",
            A5: "A5.mp3",
            C6: "C6.mp3",
            "D#6": "Ds6.mp3",
            "F#6": "Fs6.mp3",
            A6: "A6.mp3",
            C7: "C7.mp3",
            "D#7": "Ds7.mp3",
            "F#7": "Fs7.mp3",
            A7: "A7.mp3",
            C8: "C8.mp3"
        },
        release: 1.2,
        baseUrl: "https://tonejs.github.io/audio/salamander/",
        volume: -2,
        onload: () => {
            pianoLoaded = true;
            if (samplerStatusEl) {
                samplerStatusEl.textContent = "Piano ready ✓";
                samplerStatusEl.classList.add("ready");
            }
        }
    }).connect(limiter);

    // 2. Synthesizer Setup
    const filter = new Tone.Filter(1200, "lowpass").connect(limiter);
    const synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "sine" },
        envelope: { attack: 0.05, decay: 0.3, sustain: 0.4, release: 1.5 },
        volume: -10
    }).connect(filter);

    // Instrument toggle handler
    if (instrumentSelect) {
        instrumentSelect.addEventListener("change", (e) => {
            currentInstrument = e.target.value;
        });
    }

    // Active held notes tracking (midiNumber -> noteName)
    const currentlyHeldNotes = new Map();

    // Sound triggering abstraction for Mouse, Keyboard & MIDI
    async function handleNoteOn(midiNumber, velocity = 0.8) {
        Tone.start(); // Resume audio context if suspended without blocking
        const noteName = Tonal.Note.fromMidi(midiNumber);
        if (!noteName) return;

        currentlyHeldNotes.set(midiNumber, noteName);

        if (currentInstrument === "piano") {
            // Play through sampler if loaded, fallback to synth if still downloading
            if (pianoLoaded) {
                pianoSampler.triggerAttack(noteName, undefined, velocity);
            } else {
                synth.triggerAttack(noteName, undefined, velocity);
            }
        } else {
            synth.triggerAttack(noteName, undefined, velocity);
        }

        const keyEl = document.querySelector(`[data-midi="${midiNumber}"]`);
        if (keyEl) {
            keyEl.classList.add("active");
        }

        updateDetectedChord();
    }

    function handleNoteOff(midiNumber) {
        const noteName = currentlyHeldNotes.get(midiNumber) || Tonal.Note.fromMidi(midiNumber);
        currentlyHeldNotes.delete(midiNumber);

        if (noteName) {
            if (currentInstrument === "piano") {
                if (pianoLoaded) {
                    pianoSampler.triggerRelease(noteName);
                } else {
                    synth.triggerRelease(noteName);
                }
            } else {
                synth.triggerRelease(noteName);
            }
        }

        const keyEl = document.querySelector(`[data-midi="${midiNumber}"]`);
        if (keyEl) {
            keyEl.classList.remove("active");
        }

        updateDetectedChord();
    }

    async function playTone(notes) {
        await Tone.start();
        if (currentInstrument === "piano" && pianoLoaded) {
            pianoSampler.triggerAttackRelease(notes, "2.2n");
        } else {
            synth.triggerAttackRelease(notes, "1.5n");
        }
    }

    // Generate the piano keys
    function createPiano() {
        pianoEl.innerHTML = "";
        for (let i = 0; i < OCTAVES; i++) {
            const currentOctave = START_OCTAVE + i;

            notesInOctave.forEach(noteData => {
                const key = document.createElement("div");
                key.classList.add("key", noteData.type);

                const noteName = `${noteData.name}${currentOctave}`;
                const midiVal = Tonal.Note.midi(noteName);
                key.setAttribute("data-note", noteName);
                key.setAttribute("data-midi", midiVal);

                // Mouse play
                key.addEventListener("mousedown", (e) => {
                    e.preventDefault();
                    handleNoteOn(midiVal, 0.85);
                });

                key.addEventListener("mouseup", () => {
                    handleNoteOff(midiVal);
                });

                key.addEventListener("mouseleave", () => {
                    handleNoteOff(midiVal);
                });

                pianoEl.appendChild(key);
            });
        }

        // Add final high "C" key to finish the keyboard naturally
        const finalOctave = START_OCTAVE + OCTAVES;
        const finalKey = document.createElement("div");
        finalKey.classList.add("key", "white");
        const finalNoteName = `C${finalOctave}`;
        const finalMidiVal = Tonal.Note.midi(finalNoteName);
        finalKey.setAttribute("data-note", finalNoteName);
        finalKey.setAttribute("data-midi", finalMidiVal);

        finalKey.addEventListener("mousedown", (e) => {
            e.preventDefault();
            handleNoteOn(finalMidiVal, 0.85);
        });
        finalKey.addEventListener("mouseup", () => handleNoteOff(finalMidiVal));
        finalKey.addEventListener("mouseleave", () => handleNoteOff(finalMidiVal));

        pianoEl.appendChild(finalKey);

        // Center scroll view around Middle C (C4)
        setTimeout(() => {
            const middleC = document.querySelector('[data-note="C4"]');
            if (middleC && pianoContainer) {
                const containerWidth = pianoContainer.clientWidth;
                const keyOffset = middleC.offsetLeft;
                pianoContainer.scrollLeft = keyOffset - (containerWidth / 2) + 20;
            }
        }, 100);
    }

    createPiano();

    // ADSR DOM Elements
    const attackInput = document.getElementById("adsr-attack");
    const decayInput = document.getElementById("adsr-decay");
    const sustainInput = document.getElementById("adsr-sustain");
    const releaseInput = document.getElementById("adsr-release");

    const attackVal = document.getElementById("val-attack");
    const decayVal = document.getElementById("val-decay");
    const sustainVal = document.getElementById("val-sustain");
    const releaseVal = document.getElementById("val-release");

    if (waveformSelect) {
        waveformSelect.addEventListener("change", (e) => {
            synth.set({ oscillator: { type: e.target.value } });
        });
    }

    if (filterInput) {
        filterInput.addEventListener("input", (e) => {
            const val = parseFloat(e.target.value);
            filterVal.textContent = val + " Hz";
            filter.frequency.rampTo(val, 0.1);
        });
    }

    if (attackInput) {
        attackInput.addEventListener("input", (e) => {
            const val = parseFloat(e.target.value);
            attackVal.textContent = val.toFixed(2) + "s";
            synth.set({ envelope: { attack: val } });
        });
    }

    if (decayInput) {
        decayInput.addEventListener("input", (e) => {
            const val = parseFloat(e.target.value);
            decayVal.textContent = val.toFixed(2) + "s";
            synth.set({ envelope: { decay: val } });
        });
    }

    if (sustainInput) {
        sustainInput.addEventListener("input", (e) => {
            const val = parseFloat(e.target.value);
            sustainVal.textContent = val.toFixed(2);
            synth.set({ envelope: { sustain: val } });
        });
    }

    if (releaseInput) {
        releaseInput.addEventListener("input", (e) => {
            const val = parseFloat(e.target.value);
            releaseVal.textContent = val.toFixed(1) + "s";
            synth.set({ envelope: { release: val } });
        });
    }

    function clearHighlight() {
        document.querySelectorAll(".key").forEach(key => key.classList.remove("active"));
    }

    function highlightNotes(notes) {
        let firstNoteElement = null;

        notes.forEach(note => {
            const midi = Tonal.Note.midi(note);
            if (!midi) return;

            const keyEl = document.querySelector(`[data-midi="${midi}"]`);
            if (keyEl) {
                keyEl.classList.add("active");
                if (!firstNoteElement) firstNoteElement = keyEl;
            }
        });

        if (firstNoteElement) {
            firstNoteElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
    }

    // Dynamic Chord Detection from currently held notes + visual keys
    function updateDetectedChord() {
        const activeKeyNotes = Array.from(document.querySelectorAll(".key.active")).map(k => k.getAttribute("data-note"));
        const heldNotes = Array.from(currentlyHeldNotes.values());
        const allNotes = [...new Set([...activeKeyNotes, ...heldNotes])];

        if (allNotes.length === 0) {
            chordInfo.textContent = "";
            return;
        }

        const pitchClasses = allNotes.map(note => Tonal.Note.pitchClass(note)).filter(Boolean);
        const uniquePitches = [...new Set(pitchClasses)];

        if (uniquePitches.length === 0) {
            chordInfo.textContent = "";
            return;
        }

        const detectedChords = Tonal.Chord.detect(uniquePitches).map(name => {
            return name.replace(/M/, "maj");
        });

        if (detectedChords.length > 0) {
            chordInfo.textContent = `Detected: ${detectedChords.join(' or ')} | Notes: ${uniquePitches.join(' - ')}`;
        } else {
            chordInfo.textContent = `Notes: ${uniquePitches.join(' - ')}`;
        }
    }

    function getSelectedChordName() {
        const root = chordRootSelect ? chordRootSelect.value : "C";
        const type = chordTypeSelect ? chordTypeSelect.value : "";
        const bass = chordBassSelect ? chordBassSelect.value : "";
        return bass ? `${root}${type}/${bass}` : `${root}${type}`;
    }

    function handlePreview(shouldPlayAudio = true) {
        clearHighlight();
        errorMsg.textContent = "";
        chordInfo.textContent = "";

        const chordName = getSelectedChordName();
        const chord = Tonal.Chord.get(chordName);

        if (chord.empty) {
            errorMsg.textContent = "Could not parse selected chord.";
            return;
        }

        const playedNotes = [];
        const bass = chordBassSelect ? chordBassSelect.value : "";
        let chordNotes = chord.notes;

        // If there's an explicit slash bass note, voice it in the lower octave (octave 2)
        if (bass && chordNotes.length > 0 && chordNotes[0] === bass) {
            playedNotes.push(`${bass}2`);
            chordNotes = chordNotes.slice(1);
        }

        let currentOctave = 3;
        let previousMidi = -1;
        chordNotes.forEach((noteName) => {
            let tempNote = `${noteName}${currentOctave}`;
            let midiValue = Tonal.Note.midi(tempNote);

            if (midiValue < previousMidi) {
                currentOctave++;
                tempNote = `${noteName}${currentOctave}`;
                midiValue = Tonal.Note.midi(tempNote);
            }
            previousMidi = midiValue;
            playedNotes.push(tempNote);
        });

        const displayName = chord.name ? `${chord.name} (${chord.symbol})` : chord.symbol;
        chordInfo.textContent = `${displayName} | Notes: ${chord.notes.join(' - ')}`;

        highlightNotes(playedNotes);
        if (shouldPlayAudio) {
            playTone(playedNotes);
        }
    }

    // Auto-update visual & audio on dropdown change
    [chordRootSelect, chordTypeSelect, chordBassSelect].forEach(select => {
        if (select) {
            select.addEventListener("change", () => {
                handlePreview(true);
            });
        }
    });

    if (previewBtn) {
        previewBtn.addEventListener("click", () => {
            handlePreview(true);
        });
    }

    // Initial visual chord highlight (C major) without requiring autoplay permission
    setTimeout(() => {
        handlePreview(false);
    }, 200);

    // QWERTY Keyboard Mapping (Q = C4, Numbers = Sharps)
    const qwertyMap = {
        'q': 'C4', '2': 'C#4', 'w': 'D4', '3': 'D#4', 'e': 'E4',
        'r': 'F4', '5': 'F#4', 't': 'G4', '6': 'G#4', 'y': 'A4',
        '7': 'A#4', 'u': 'B4', 'i': 'C5', '9': 'C#5', 'o': 'D5',
        '0': 'D#5', 'p': 'E5', '[': 'F5'
    };

    const activeQwertyKeys = new Set();

    window.addEventListener("keydown", (e) => {
        const tag = e.target.tagName ? e.target.tagName.toLowerCase() : "";
        if (tag === 'input' || tag === 'select') return;

        const key = e.key.toLowerCase();
        if (qwertyMap[key] && !activeQwertyKeys.has(key)) {
            activeQwertyKeys.add(key);
            const note = qwertyMap[key];
            const midi = Tonal.Note.midi(note);
            handleNoteOn(midi, 0.85);
        }
    });

    window.addEventListener("keyup", (e) => {
        const key = e.key.toLowerCase();
        if (qwertyMap[key]) {
            activeQwertyKeys.delete(key);
            const note = qwertyMap[key];
            const midi = Tonal.Note.midi(note);
            handleNoteOff(midi);
        }
    });

    // 4. Fullscreen Toggle Handling
    const fullscreenBtn = document.getElementById("fullscreen-btn");
    if (fullscreenBtn) {
        fullscreenBtn.addEventListener("click", () => {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(err => {
                    console.warn("Fullscreen error:", err);
                });
            } else {
                document.exitFullscreen().catch(err => {
                    console.warn("Exit fullscreen error:", err);
                });
            }
        });

        document.addEventListener("fullscreenchange", () => {
            if (document.fullscreenElement) {
                fullscreenBtn.textContent = "⤡ Exit Fullscreen";
                fullscreenBtn.classList.add("active-fullscreen");
            } else {
                fullscreenBtn.textContent = "⛶ Fullscreen";
                fullscreenBtn.classList.remove("active-fullscreen");
            }
        });
    }

    // 3. Web MIDI System Integration
    function flashMidiIndicator() {
        if (!midiDot) return;
        midiDot.classList.add("flash");
        setTimeout(() => midiDot.classList.remove("flash"), 120);
    }

    function handleMIDIMessage(event) {
        const [status, noteNumber, velocity] = event.data;
        const command = status >> 4; // 9 = Note On, 8 = Note Off

        flashMidiIndicator();

        if (command === 9 && velocity > 0) {
            handleNoteOn(noteNumber, velocity / 127);
        } else if (command === 8 || (command === 9 && velocity === 0)) {
            handleNoteOff(noteNumber);
        }
    }

    let isInitializingMidi = false;
    async function initWebMIDI() {
        if (!navigator.requestMIDIAccess) {
            if (midiDot) midiDot.className = "status-dot disabled";
            if (midiStatusText) midiStatusText.textContent = "Web MIDI not supported";
            return;
        }

        if (isInitializingMidi) return;
        isInitializingMidi = true;
        if (midiStatusText) midiStatusText.textContent = "Connecting MIDI...";

        try {
            const midiAccess = await navigator.requestMIDIAccess({ sysex: false });

            function updateDevices() {
                const inputs = Array.from(midiAccess.inputs.values());
                if (inputs.length > 0) {
                    const names = inputs.map(i => i.name || "MIDI Keyboard").join(", ");
                    if (midiDot) midiDot.className = "status-dot connected";
                    if (midiStatusText) midiStatusText.textContent = `MIDI: ${names}`;
                } else {
                    if (midiDot) midiDot.className = "status-dot listening";
                    if (midiStatusText) midiStatusText.textContent = "MIDI: Waiting for device...";
                }

                inputs.forEach(input => {
                    input.onmidimessage = handleMIDIMessage;
                });
            }

            midiAccess.onstatechange = updateDevices;
            updateDevices();
        } catch (err) {
            console.warn("MIDI permission or access error:", err);
            if (midiDot) midiDot.className = "status-dot disabled";
            if (midiStatusText) midiStatusText.textContent = "MIDI: Click to authorize";
        } finally {
            isInitializingMidi = false;
        }
    }

    async function checkMidiPermission() {
        if (!navigator.requestMIDIAccess) {
            if (midiDot) midiDot.className = "status-dot disabled";
            if (midiStatusText) midiStatusText.textContent = "Web MIDI not supported";
            return;
        }

        if (midiDot) midiDot.className = "status-dot listening";
        if (midiStatusText) midiStatusText.textContent = "MIDI: Click to connect";

        if (navigator.permissions && navigator.permissions.query) {
            try {
                const perm = await navigator.permissions.query({ name: "midi" });
                if (perm.state === "granted") {
                    initWebMIDI();
                } else {
                    perm.onchange = () => {
                        if (perm.state === "granted") initWebMIDI();
                    };
                }
            } catch (e) {
                // If query is not supported, remain on "Click to connect"
            }
        }
    }

    if (midiPill) {
        midiPill.addEventListener("click", () => {
            initWebMIDI();
        });
    }

    checkMidiPermission();
});
