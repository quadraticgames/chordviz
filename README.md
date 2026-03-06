# Chord Visualizer

A sleek, modern web application for visualizing and synthesizing musical chords in the browser.

## Features

- **String Parsing:** Enter any chord name (e.g., `Cmaj9`, `F#m7b5`, `Eb13#11`) and instantly see the correct notes highlighted.
- **Interactive Piano:** A responsive 3-octave piano keyboard built with CSS. Play individual notes or let the chord parser highlight them for you.
- **Real-time Polyphonic Synthesizer:** Hear the exact chord using Tone.js. Includes ADSR envelope controls and lowpass filter sweeps.
- **Waveform Selection:** Easily toggle between sine, triangle, square, and sawtooth oscillator inputs.
- **Chord Detection Engine:** Play notes by clicking on the keyboard or using the built-in QWERTY keyboard mapping, and the engine will detect and name the chord you are playing on the fly.
- **QWERTY Support:** Use your physical computer keyboard like a MIDI controller. 

## Tech Stack

- **HTML5 & CSS3** (Custom Glassmorphism UI)
- **Vanilla JavaScript** 
- **Tonal.js** (Music theory and chord parsing)
- **Tone.js** (Web Audio API Synthesizer)

## Installation

No build steps are required! Just open `index.html` in your web browser. 
