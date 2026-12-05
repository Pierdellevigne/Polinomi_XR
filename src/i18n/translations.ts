import type {SpecialFormulaId} from '../shared/protocol.ts';
import type {TermKey} from '../math/polynomials.ts';

export type LanguageCode = 'en' | 'it' | 'es' | 'fr' | 'de' | 'pt';

export interface LanguageMeta {
  code: LanguageCode;
  shortLabel: string;
  nativeName: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  {code: 'en', shortLabel: 'EN', nativeName: 'English'},
  {code: 'it', shortLabel: 'IT', nativeName: 'Italiano'},
  {code: 'es', shortLabel: 'ES', nativeName: 'Español'},
  {code: 'fr', shortLabel: 'FR', nativeName: 'Français'},
  {code: 'de', shortLabel: 'DE', nativeName: 'Deutsch'},
  {code: 'pt', shortLabel: 'PT', nativeName: 'Português'},
];

export interface TranslationBundle {
  nav: {
    theory: string;
    special: string;
    exercise: string;
    alignView: string;
    alignAll: string;
    wifiSolo: string;
    wifiConnecting: string;
    langModalTitle: string;
    close: string;
  };
  theory: {
    header: string;
    mode3D: string;
    mode2D: string;
    prev: string;
    nextTopic: string;
    termX2: string;
    termX1: string;
    termC0: string;
    tiles2DTitle: string;
    topics: Array<{
      title: string;
      subtitle: string;
      summary: string;
      keyRule: string;
    }>;
  };
  special: {
    header: string;
    lengthA: string;
    lengthB: string;
    explodeView: string;
    autoSnapAll: string;
    dragHint: string;
    assembledCount: (count: number, total: number) => string;
    hoverPiece: (label: string, tag: string) => string;
    snappedPiece: (label: string, expanded: string) => string;
    placedPiece: (label: string, tag: string) => string;
    completedFormula: (sym: string, exp: string) => string;
    formulas: Record<
      SpecialFormulaId,
      {name: string; insight: string}
    >;
  };
  exercise: {
    header: string;
    ruleCardBtn: string;
    demoBtn: string;
    skipDemoBtn: string;
    demoHeadline: string;
    demoSteps: [string, string, string, string];
    targetHiddenNote: string;
    addBtn: string;
    subBtn: string;
    cancelPairsBtn: string;
    checkBtn: string;
    resetBtn: string;
    prevBtn: string;
    nextBtn: string;
    workspacePrefix: string;
    readyHeadline: string;
    readyBody: string;
    readyZeroPairBody: string;
    zeroCancelledHeadline: string;
    zeroCancelledDetail: (sym: string) => string;
    zeroCancelledSimple: string;
    alreadySimplifiedHeadline: string;
    alreadySimplifiedBody: string;
    conceptPopupHeader: string;
    gotItBtn: string;
    praiseLines: string[];
    targetMatchedHeadline: string;
    lookZeroPairsHeadline: string;
    lookZeroPairsBody: string;
    checkSignHeadline: string;
    checkSignBody: (shape: string) => string;
    fullAreaHeadline: string;
    fullAreaBody: string;
    almostHeadline: string;
    almostMismatchBody: (shape: string) => string;
    almostGenericBody: string;
    shapes: Record<TermKey, string>;
    exercises: Array<{title: string; prompt: string}>;
    rules: Record<
      string,
      {title: string; formula: string; explanation: string}
    >;
  };
  colocation: {
    header: string;
    close: string;
    soloDefault: string;
    connecting: string;
    connectedSolo: string;
    roomStatus: (code: string, role: string, count: number) => string;
    hostRole: string;
    guestRole: string;
    questUrlPrefix: string;
    noOtherRooms: string;
    sharingRoom: (code: string) => string;
    activeRooms: (list: string) => string;
    joinRoomBtn: (code: string, count: number) => string;
    hostSpace: string;
    leaveRoom: string;
    joinCode: string;
    refresh: string;
    alignMyView: string;
    alignAllHeadsets: string;
    roomPlaceholder: string;
    creatingRoom: string;
    roomCodeBanner: (code: string) => string;
    emptyCodeHint: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en: {
    nav: {
      theory: '1 · Theory',
      special: '2 · Special Products',
      exercise: '3 · Exercises',
      alignView: 'Align View',
      alignAll: 'Align All',
      wifiSolo: 'Wi-Fi: Solo',
      wifiConnecting: 'Wi-Fi: …',
      langModalTitle: 'INTERACTION LANGUAGE',
      close: 'Close',
    },
    theory: {
      header: 'POLYNOMIAL THEORY',
      mode3D: 'Mode: 3D Model',
      mode2D: 'Mode: 2D Graph',
      prev: 'Prev',
      nextTopic: 'Next Topic',
      termX2: 'x² term (a)',
      termX1: 'x term (b)',
      termC0: 'Constant (c)',
      tiles2DTitle: '2D Algebra Tiles',
      topics: [
        {
          title: '1. Polynomial Anatomy',
          subtitle: 'Monomials, Coefficients & Degree',
          summary:
            'A polynomial is a sum of monomials (terms like 2x² or -3x). Each term has a numeric coefficient and a variable power. The highest exponent determines the polynomial’s degree.',
          keyRule:
            'Standard Form: order terms from highest exponent to lowest (x³ -> x² -> x -> constant).',
        },
        {
          title: '2. Like Terms & Shape',
          subtitle: 'Why only matching powers combine',
          summary:
            'In 3D algebra, x² is a flat square tile, x is a rectangular bar, and 1 is a small unit block. You can combine 2x + 3x = 5x because they share the exact same shape and dimension.',
          keyRule:
            'Like Terms have identical variable powers; add or subtract only their coefficients.',
        },
        {
          title: '3. Add & Subtract',
          subtitle: 'Zero pairs and sign flipping',
          summary:
            'Adding polynomials groups matching shapes together. Subtracting a polynomial reverses the sign of every term inside the parentheses—turning positive blocks into negative ones and vice versa.',
          keyRule:
            'Zero Pair: (+x) + (-x) = 0. Subtracting (-a) is identical to adding (+a).',
        },
        {
          title: '4. Geometric Products',
          subtitle: 'Area and volume as algebra',
          summary:
            'Multiplying two binomials like (a + b)(a + b) builds a physical rectangle or cube. Breaking that shape into sub-prisms reveals every term of a special product formula!',
          keyRule:
            'Area = width × height. Every sub-region is one term in the expanded polynomial.',
        },
      ],
    },
    special: {
      header: 'SPECIAL PRODUCTS 3D BUILDER',
      lengthA: 'Length a',
      lengthB: 'Length b',
      explodeView: 'Explode View',
      autoSnapAll: 'Auto-Snap All',
      dragHint: 'Drag any 3D prism into the glowing frame to construct the formula.',
      assembledCount: (c, t) => `Assembled: ${c} / ${t} pieces`,
      hoverPiece: (l, tag) => `Piece: ${l} (${tag}) — drag into frame or tap to snap!`,
      snappedPiece: (l, exp) => `Snapped ${l} into ${exp}!`,
      placedPiece: (l, tag) => `Placed ${l} (${tag}) cleanly!`,
      completedFormula: (sym, exp) => `Complete! ${sym} = ${exp}`,
      formulas: {
        sumSq: {
          name: 'Square of a Sum',
          insight:
            'A square of side (a + b) splits into one a² square, two ab rectangles, and one b² square.',
        },
        diffSq: {
          name: 'Square of a Difference',
          insight:
            'Start with a². Removing two a×b strips subtracts the b² corner twice, so we add +b² back!',
        },
        diffOfSq: {
          name: 'Difference of Squares',
          insight:
            'A rectangle of width (a + b) and depth (a - b) rearranges cleanly into a² with the b² corner removed.',
        },
        sumCube: {
          name: 'Cube of a Sum',
          insight:
            'A cube of side (a + b) divides into 8 prisms: one a³ cube, three a²b slabs, three ab² bars, and one b³ corner cube.',
        },
      },
    },
    exercise: {
      header: '3D PRACTICE LAB',
      ruleCardBtn: 'Rule Card',
      demoBtn: 'Demo',
      skipDemoBtn: 'Start Exercise 1',
      demoHeadline: 'Quick Demo · Add & Subtract Bricks',
      demoSteps: [
        '1. Select "+ Add" and place solid positive bricks (x² + 2x).',
        '2. Switch to "- Subtract" to add translucent pink negative bricks (-x).',
        '3. Opposite pairs (+x) + (-x) cancel to 0, leaving x² + x.',
        '4. Press "Check" — solving reveals the 3D Target Solution!',
      ],
      targetHiddenNote: '3D Target Solution is revealed when you solve the exercise!',
      addBtn: '+ Add',
      subBtn: '- Subtract',
      cancelPairsBtn: 'Cancel Pairs',
      checkBtn: 'Check',
      resetBtn: 'Reset',
      prevBtn: 'Prev',
      nextBtn: 'Next',
      workspacePrefix: 'Your Workspace:',
      readyHeadline: 'Ready to Build',
      readyBody: 'Drag or tap blocks from the front tray to add or subtract them on your workspace.',
      readyZeroPairBody: 'Tap a block with an opposite partner, drag opposite blocks together, or press Cancel Pairs.',
      zeroCancelledHeadline: 'Zero Pair Cancelled!',
      zeroCancelledDetail: (sym) => `Nice! (+${sym}) + (-${sym}) = 0.`,
      zeroCancelledSimple: 'Opposite blocks cancelled out cleanly, leaving only like terms.',
      alreadySimplifiedHeadline: 'Already Simplified',
      alreadySimplifiedBody: 'No opposite positive/negative pairs remain on the pad.',
      conceptPopupHeader: 'CONCEPT POP-UP',
      gotItBtn: 'Got It',
      targetMatchedHeadline: 'Target Matched!',
      praiseLines: [
        'Brilliant work! Every degree matches — the 3D target is now revealed.',
        'Spot on! Your algebraic blocks are completely balanced.',
        'Great mathematical thinking! You nailed that expression.',
        'Excellent! All like terms and signs are solved.',
      ],
      lookZeroPairsHeadline: 'Look for Zero Pairs',
      lookZeroPairsBody:
        'You are making solid progress! Notice you have both positive and negative blocks of the same shape—opposite pairs cancel out to zero.',
      checkSignHeadline: 'Check Your Sign Direction',
      checkSignBody: (shape) =>
        `Good effort! Double-check the sign/polarity of your ${shape}. Remember how subtracting or negating flips signs.`,
      fullAreaHeadline: 'Think About the Full Area',
      fullAreaBody:
        'Nice start on the square corners! When squaring a binomial, don’t forget the rectangular middle terms.',
      almostHeadline: 'Almost There — Keep Exploring',
      almostMismatchBody: (shape) =>
        `You’re on the right track! Re-check the count and signs of your ${shape} carefully.`,
      almostGenericBody: 'Keep checking each shape group against the problem expression!',
      shapes: {
        x3: 'x³ cubes',
        x2: 'x² square tiles',
        x1: 'x bars',
        c0: 'unit blocks',
      },
      exercises: [
        {
          title: 'Exercise 1 · Polynomial Sum',
          prompt: 'Combine blocks in the workspace to solve:\n(x² + 2x) + (x + 2)',
        },
        {
          title: 'Exercise 2 · Subtracting Terms',
          prompt: 'Starting from (2x² + 3x + 1), subtract (x² + 2x - 1) in your workspace.',
        },
        {
          title: 'Exercise 3 · Cancel Zero Pairs',
          prompt: 'Simplify (2x² - x² - x + 1 - 1) on your workspace:\ncancel every opposite (+ / -) pair until none remain, then press Check.',
        },
        {
          title: 'Exercise 4 · Construct (x + 1)²',
          prompt: 'Build the polynomial expansion of (x + 1)² in 3D.',
        },
        {
          title: 'Exercise 5 · Subtract Polynomials',
          prompt: 'Build the result of (2x² - x + 3) - (x² - 2x + 1) by adding or subtracting 3D blocks.',
        },
      ],
      rules: {
        likeTerms: {
          title: 'Rule: Combining Like Terms',
          formula: 'm·xⁿ + k·xⁿ = (m + k)·xⁿ',
          explanation:
            'Only terms with the exact same variable and exponent can combine. In 3D, square x² tiles never merge into linear x bars—count each shape separately.',
        },
        subtractSign: {
          title: 'Rule: Subtracting Polynomials',
          formula: 'A - (B - C) = A - B + C',
          explanation:
            'Subtracting a block is the same as adding its opposite sign. Watch carefully when subtracting a negative term: two negatives invert back to positive!',
        },
        zeroPair: {
          title: 'Concept: Additive Inverses (Zero Pairs)',
          formula: '(+xⁿ) + (-xⁿ) = 0',
          explanation:
            'A positive block and a matching negative block of the same degree cancel to zero. Clearing zero pairs leaves your polynomial in simplest form.',
        },
        squareSum: {
          title: 'Special Product: Square of a Sum',
          formula: '(x + 1)² = x² + 2x + 1',
          explanation:
            'Squaring a binomial never equals just x² + 1! Think of the 2D square with side (x + 1): beside x² and 1², there are two x·1 rectangles.',
        },
        cubicDegree: {
          title: 'Concept: Standard Degree Balance',
          formula: 'P(x) = a·x² + b·x + c',
          explanation:
            'Check each degree independently: first compare the x² squares, then the x bars, and finally the constant unit cubes.',
        },
      },
    },
    colocation: {
      header: 'WI-FI CO-LOCATION',
      close: 'Close',
      soloDefault: 'Solo Mode (Connect over local Wi-Fi to share space)',
      connecting: 'Connecting to local Wi-Fi server…',
      connectedSolo: 'PeerJS P2P Ready · Solo Mode',
      roomStatus: (code, role, count) =>
        `Room ${code} (${role}) · ${count} headset${count === 1 ? '' : 's'} linked`,
      hostRole: 'HOST',
      guestRole: 'GUEST',
      questUrlPrefix: 'Share Link:',
      noOtherRooms: 'Share the room code with students to join.',
      sharingRoom: (code) => `Room ${code} active via P2P. Share code or link!`,
      activeRooms: (list) => `Discovered rooms: ${list}`,
      joinRoomBtn: (code, count) => `Join Room ${code} (${count})`,
      hostSpace: 'Host Space',
      leaveRoom: 'Leave Room',
      joinCode: 'Join Code',
      refresh: 'Refresh',
      alignMyView: 'Align My View',
      alignAllHeadsets: 'Align All Headsets',
      roomPlaceholder: 'Room code (optional for Host)',
      creatingRoom: 'Starting PeerJS host room…',
      roomCodeBanner: (code) => `ROOM CODE: ${code}`,
      emptyCodeHint: 'Enter a room code (e.g. A4B2) or tap a discovered room.',
    },
  },
  it: {
    nav: {
      theory: '1 · Teoria',
      special: '2 · Prodotti Notevoli',
      exercise: '3 · Esercizi',
      alignView: 'Allinea Vista',
      alignAll: 'Allinea Tutti',
      wifiSolo: 'Wi-Fi: Solo',
      wifiConnecting: 'Wi-Fi: …',
      langModalTitle: 'LINGUA DI INTERAZIONE',
      close: 'Chiudi',
    },
    theory: {
      header: 'TEORIA DEI POLINOMI',
      mode3D: 'Vista: Modello 3D',
      mode2D: 'Vista: Grafico 2D',
      prev: 'Prec',
      nextTopic: 'Prossimo',
      termX2: 'Termine x² (a)',
      termX1: 'Termine x (b)',
      termC0: 'Termine noto (c)',
      tiles2DTitle: 'Tessere Algebriche 2D',
      topics: [
        {
          title: '1. Anatomia del Polinomio',
          subtitle: 'Monomi, Coefficienti e Grado',
          summary:
            'Un polinomio è la somma algebrica di monomi (come 2x² o -3x). Ogni termine ha un coefficiente numerico e una parte letterale. L’esponente massimo indica il grado.',
          keyRule:
            'Forma normale: ordina i termini dal grado maggiore al minore (x³ -> x² -> x -> costante).',
        },
        {
          title: '2. Termini Simili e Forme',
          subtitle: 'Perché si sommano solo potenze uguali',
          summary:
            'In 3D, x² è una piastra quadrata, x una barra rettangolare e 1 un cubetto unitario. Puoi unire 2x + 3x = 5x perché hanno la stessa forma e dimensione.',
          keyRule:
            'Monomi simili hanno identica parte letterale: somma o sottrai solo i coefficienti.',
        },
        {
          title: '3. Somma e Sottrazione',
          subtitle: 'Coppie nulle e cambio di segno',
          summary:
            'Sommare polinomi unisce le forme uguali. Sottrarre un polinomio cambia il segno di ogni termine tra parentesi, trasformando i blocchi positivi in negativi e viceversa.',
          keyRule:
            'Coppia nulla: (+x) + (-x) = 0. Sottrarre (-a) equivale ad aggiungere (+a).',
        },
        {
          title: '4. Prodotti Geometrici',
          subtitle: 'Area e volume come algebra',
          summary:
            'Moltiplicare due binomi come (a + b)(a + b) costruisce un rettangolo o un cubo fisico. Scomporlo in prismi rivela ogni termine di un prodotto notevole!',
          keyRule:
            'Area = base × altezza. Ogni sotto-regione rappresenta un termine dello sviluppo.',
        },
      ],
    },
    special: {
      header: 'COSTRUTTORE 3D PRODOTTI NOTEVOLI',
      lengthA: 'Lato a',
      lengthB: 'Lato b',
      explodeView: 'Vista Esplosa',
      autoSnapAll: 'Componi Tutto',
      dragHint: 'Trascina qualsiasi prisma 3D nella cornice luminosa per costruire la formula.',
      assembledCount: (c, t) => `Assemblati: ${c} / ${t} pezzi`,
      hoverPiece: (l, tag) => `Pezzo: ${l} (${tag}) — trascina o tocca per incastrare!`,
      snappedPiece: (l, exp) => `Incastrato ${l} in ${exp}!`,
      placedPiece: (l, tag) => `Posizionato ${l} (${tag})!`,
      completedFormula: (sym, exp) => `Completato! ${sym} = ${exp}`,
      formulas: {
        sumSq: {
          name: 'Quadrato di un binomio (+)',
          insight:
            'Un quadrato di lato (a + b) si divide in un quadrato a², due rettangoli ab e un quadrato b².',
        },
        diffSq: {
          name: 'Quadrato di una differenza',
          insight:
            'Parti da a². Togliendo due strisce a×b sottrai l’angolo b² due volte, quindi riaggiungiamo +b²!',
        },
        diffOfSq: {
          name: 'Somma per differenza',
          insight:
            'Un rettangolo di lati (a + b) e (a - b) si ricompone esattamente in a² meno il quadrato b².',
        },
        sumCube: {
          name: 'Cubo di un binomio (+)',
          insight:
            'Un cubo di lato (a + b) si divide in 8 prismi: un cubo a³, tre lastre a²b, tre barre ab² e un cubo b³.',
        },
      },
    },
    exercise: {
      header: 'LABORATORIO ESERCIZI 3D',
      ruleCardBtn: 'Regola',
      demoBtn: 'Demo',
      skipDemoBtn: 'Inizia Esercizio 1',
      demoHeadline: 'Demo Rapida · Aggiungi e Sottrai',
      demoSteps: [
        '1. Scegli "+ Aggiungi" e posiziona i mattoncini positivi (x² + 2x).',
        '2. Passa a "- Sottrai" per inserire i mattoncini rosa traslucidi (-x).',
        '3. Le coppie opposte (+x) + (-x) si annullano, lasciando x² + x.',
        '4. Premi "Verifica": completando l’esercizio appare la Soluzione 3D!',
      ],
      targetHiddenNote: 'La Soluzione 3D Obiettivo apparirà quando completi l’esercizio!',
      addBtn: '+ Aggiungi',
      subBtn: '- Sottrai',
      cancelPairsBtn: 'Annulla Coppie',
      checkBtn: 'Verifica',
      resetBtn: 'Ripristina',
      prevBtn: 'Prec',
      nextBtn: 'Succ',
      workspacePrefix: 'Il tuo spazio:',
      readyHeadline: 'Pronto per costruire',
      readyBody: 'Trascina o tocca i blocchi dal vassoio per aggiungerli o sottrarli sul banco.',
      readyZeroPairBody: 'Tocca un blocco con il suo opposto, trascina i blocchi opposti insieme o premi Annulla Coppie.',
      zeroCancelledHeadline: 'Coppia Nulla Annullata!',
      zeroCancelledDetail: (sym) => `Ottimo! (+${sym}) + (-${sym}) = 0.`,
      zeroCancelledSimple: 'I blocchi opposti si sono annullati, lasciando solo i termini simili.',
      alreadySimplifiedHeadline: 'Già Semplificato',
      alreadySimplifiedBody: 'Non ci sono più coppie opposte positivo/negativo sul banco.',
      conceptPopupHeader: 'PROMEMORIA REGOLA',
      gotItBtn: 'Capito',
      targetMatchedHeadline: 'Obiettivo Raggiunto!',
      praiseLines: [
        'Ottimo lavoro! Ecco svelato il modello 3D obiettivo.',
        'Perfetto! I tuoi blocchi algebrici sono completamente bilanciati.',
        'Grande ragionamento matematico! Espressione centrata.',
        'Eccellente! Tutti i termini simili e i segni coincidono.',
      ],
      lookZeroPairsHeadline: 'Cerca le Coppie Nulle',
      lookZeroPairsBody:
        'Sei sulla buona strada! Nota che hai blocchi positivi e negativi della stessa forma: le coppie opposte si annullano.',
      checkSignHeadline: 'Controlla il Segno',
      checkSignBody: (shape) =>
        `Buon tentativo! Ricontrolla il segno dei tuoi ${shape}. Ricorda come la sottrazione inverte i segni.`,
      fullAreaHeadline: 'Pensa all’Area Completa',
      fullAreaBody:
        'Buon inizio con i quadrati! Nel quadrato di un binomio non dimenticare i rettangoli intermedi.',
      almostHeadline: 'Quasi Fatto — Continua così',
      almostMismatchBody: (shape) =>
        `Sei sulla strada giusta! Ricontrolla numero e segno dei tuoi ${shape}.`,
      almostGenericBody: 'Continua a verificare ogni gruppo di forme rispetto all’espressione!',
      shapes: {
        x3: 'cubi x³',
        x2: 'piastre quadrate x²',
        x1: 'barre x',
        c0: 'blocchi unitari',
      },
      exercises: [
        {
          title: 'Esercizio 1 · Somma di Polinomi',
          prompt: 'Combina i blocchi sul banco per risolvere:\n(x² + 2x) + (x + 2)',
        },
        {
          title: 'Esercizio 2 · Sottrazione di Termini',
          prompt: 'Partendo da (2x² + 3x + 1), sottrai (x² + 2x - 1) sul tuo banco.',
        },
        {
          title: 'Esercizio 3 · Annulla Coppie Nulle',
          prompt: 'Semplifica (2x² - x² - x + 1 - 1) sul banco:\nannulla tutte le coppie opposte (+ / -) finché non ne restano, poi premi Verifica.',
        },
        {
          title: 'Esercizio 4 · Costruisci (x + 1)²',
          prompt: 'Costruisci in 3D lo sviluppo di (x + 1)².',
        },
        {
          title: 'Esercizio 5 · Sottrai Polinomi',
          prompt: 'Ricava il risultato di (2x² - x + 3) - (x² - 2x + 1) aggiungendo o sottraendo blocchi 3D.',
        },
      ],
      rules: {
        likeTerms: {
          title: 'Regola: Riduzione dei Termini Simili',
          formula: 'm·xⁿ + k·xⁿ = (m + k)·xⁿ',
          explanation:
            'Solo i termini con la stessa variabile ed esponente si sommano. In 3D, le piastre x² non si fondono mai con le barre x.',
        },
        subtractSign: {
          title: 'Regola: Sottrazione tra Polinomi',
          formula: 'A - (B - C) = A - B + C',
          explanation:
            'Sottrarre un blocco equivale ad aggiungere il suo opposto. Attenzione ai termini negativi: meno per meno diventa più!',
        },
        zeroPair: {
          title: 'Concetto: Opposti (Coppie Nulle)',
          formula: '(+xⁿ) + (-xⁿ) = 0',
          explanation:
            'Un blocco positivo e uno negativo dello stesso grado si annullano a zero, semplificando il polinomio.',
        },
        squareSum: {
          title: 'Prodotto Notevole: Quadrato di Binomio',
          formula: '(x + 1)² = x² + 2x + 1',
          explanation:
            'Il quadrato di un binomio non è mai solo x² + 1! Nel quadrato di lato (x + 1), oltre a x² e 1², ci sono due rettangoli x·1.',
        },
        cubicDegree: {
          title: 'Concetto: Bilanciamento per Grado',
          formula: 'P(x) = a·x² + b·x + c',
          explanation:
            'Controlla ogni grado separatamente: prima i quadrati x², poi le barre x e infine i cubetti unitari.',
        },
      },
    },
    colocation: {
      header: 'CO-LOCAZIONE WI-FI',
      close: 'Chiudi',
      soloDefault: 'Modalità Singola (Connettiti via Wi-Fi per condividere lo spazio)',
      connecting: 'Connessione al server Wi-Fi locale…',
      connectedSolo: 'PeerJS P2P Pronto · Modalità Singola',
      roomStatus: (code, role, count) =>
        `Stanza ${code} (${role}) · ${count} visor${count === 1 ? 'e' : 'i'} conness${count === 1 ? 'o' : 'i'}`,
      hostRole: 'HOST',
      guestRole: 'OSPITE',
      questUrlPrefix: 'Link Condivisione:',
      noOtherRooms: 'Condividi il codice stanza per far entrare altri visori.',
      sharingRoom: (code) => `Stanza ${code} attiva in P2P. Condividi codice o link!`,
      activeRooms: (list) => `Stanze trovate: ${list}`,
      joinRoomBtn: (code, count) => `Entra in ${code} (${count})`,
      hostSpace: 'Ospita Spazio',
      leaveRoom: 'Esci',
      joinCode: 'Entra Codice',
      refresh: 'Aggiorna',
      alignMyView: 'Allinea la Mia Vista',
      alignAllHeadsets: 'Allinea Tutti i Visori',
      roomPlaceholder: 'Codice stanza (opzionale per Host)',
      creatingRoom: 'Avvio stanza host PeerJS…',
      roomCodeBanner: (code) => `CODICE STANZA: ${code}`,
      emptyCodeHint: 'Inserisci un codice stanza (es. A4B2) o tocca una stanza attiva.',
    },
  },
  es: {
    nav: {
      theory: '1 · Teoría',
      special: '2 · Productos Notables',
      exercise: '3 · Ejercicios',
      alignView: 'Alinear Vista',
      alignAll: 'Alinear Todos',
      wifiSolo: 'Wi-Fi: Solo',
      wifiConnecting: 'Wi-Fi: …',
      langModalTitle: 'IDIOMA DE INTERACCIÓN',
      close: 'Cerrar',
    },
    theory: {
      header: 'TEORÍA DE POLINOMIOS',
      mode3D: 'Vista: Modelo 3D',
      mode2D: 'Vista: Gráfico 2D',
      prev: 'Ant',
      nextTopic: 'Siguiente',
      termX2: 'Término x² (a)',
      termX1: 'Término x (b)',
      termC0: 'Constante (c)',
      tiles2DTitle: 'Fichas Algebraicas 2D',
      topics: [
        {
          title: '1. Anatomía del Polinomio',
          subtitle: 'Monomios, Coeficientes y Grado',
          summary:
            'Un polinomio es una suma de monomios (como 2x² o -3x). Cada término tiene un coeficiente numérico y una potencia. El mayor exponente define el grado.',
          keyRule:
            'Forma estándar: ordena de mayor a menor exponente (x³ -> x² -> x -> constante).',
        },
        {
          title: '2. Términos Semejantes',
          subtitle: 'Por qué solo se combinan potencias iguales',
          summary:
            'En 3D, x² es una losa cuadrada, x una barra y 1 un cubo unidad. Puedes sumar 2x + 3x = 5x porque tienen exactamente la misma forma.',
          keyRule:
            'Términos semejantes tienen idéntica potencia; suma o resta solo sus coeficientes.',
        },
        {
          title: '3. Sumar y Restar',
          subtitle: 'Pares nulos y cambio de signo',
          summary:
            'Sumar agrupa formas iguales. Restar un polinomio invierte el signo de cada término dentro del paréntesis.',
          keyRule:
            'Par nulo: (+x) + (-x) = 0. Restar (-a) equivale a sumar (+a).',
        },
        {
          title: '4. Productos Geométricos',
          subtitle: 'Área y volumen como álgebra',
          summary:
            'Multiplicar dos binomios como (a + b)(a + b) forma un rectángulo o cubo físico. Dividirlo en prismas revela cada término del producto notable.',
          keyRule:
            'Área = base × altura. Cada subregión es un término del polinomio expandido.',
        },
      ],
    },
    special: {
      header: 'CONSTRUCTOR 3D PRODUCTOS NOTABLES',
      lengthA: 'Longitud a',
      lengthB: 'Longitud b',
      explodeView: 'Vista Explosión',
      autoSnapAll: 'Encajar Todo',
      dragHint: 'Arrastra cualquier prisma 3D al marco brillante para construir la fórmula.',
      assembledCount: (c, t) => `Ensamblados: ${c} / ${t} piezas`,
      hoverPiece: (l, tag) => `Pieza: ${l} (${tag}) — ¡arrastra o toca para encajar!`,
      snappedPiece: (l, exp) => `¡Encajado ${l} en ${exp}!`,
      placedPiece: (l, tag) => `¡Colocado ${l} (${tag})!`,
      completedFormula: (sym, exp) => `¡Completo! ${sym} = ${exp}`,
      formulas: {
        sumSq: {
          name: 'Cuadrado de una Suma',
          insight:
            'Un cuadrado de lado (a + b) se divide en un cuadrado a², dos rectángulos ab y un cuadrado b².',
        },
        diffSq: {
          name: 'Cuadrado de una Diferencia',
          insight:
            'Empieza con a². Quitar dos tiras a×b resta la esquina b² dos veces, ¡así que sumamos +b²!',
        },
        diffOfSq: {
          name: 'Diferencia de Cuadrados',
          insight:
            'Un rectángulo de ancho (a + b) y fondo (a - b) se reorganiza en a² menos la esquina b².',
        },
        sumCube: {
          name: 'Cubo de una Suma',
          insight:
            'Un cubo de lado (a + b) se divide en 8 prismas: un cubo a³, tres placas a²b, tres barras ab² y un cubo b³.',
        },
      },
    },
    exercise: {
      header: 'LABORATORIO 3D',
      ruleCardBtn: 'Regla',
      demoBtn: 'Demo',
      skipDemoBtn: 'Empezar Ejercicio 1',
      demoHeadline: 'Demo Rápida · Sumar y Restar',
      demoSteps: [
        '1. Elige "+ Sumar" y coloca ladrillos positivos sólidos (x² + 2x).',
        '2. Cambia a "- Restar" para añadir ladrillos rosas translúcidos (-x).',
        '3. Los pares opuestos (+x) + (-x) se anulan a 0, dejando x² + x.',
        '4. Pulsa "Comprobar": ¡al acertar se revela la Solución 3D!',
      ],
      targetHiddenNote: '¡La Solución Objetivo 3D aparecerá cuando completes el ejercicio!',
      addBtn: '+ Sumar',
      subBtn: '- Restar',
      cancelPairsBtn: 'Anular Pares',
      checkBtn: 'Comprobar',
      resetBtn: 'Reiniciar',
      prevBtn: 'Ant',
      nextBtn: 'Sig',
      workspacePrefix: 'Tu espacio:',
      readyHeadline: 'Listo para Construir',
      readyBody: 'Arrastra o toca bloques de la bandeja para sumarlos o restarlos en tu mesa.',
      readyZeroPairBody: 'Toca un bloque con su opuesto, junta bloques opuestos o pulsa Anular Pares.',
      zeroCancelledHeadline: '¡Par Nulo Anulado!',
      zeroCancelledDetail: (sym) => `¡Bien! (+${sym}) + (-${sym}) = 0.`,
      zeroCancelledSimple: 'Los bloques opuestos se cancelaron dejando solo términos semejantes.',
      alreadySimplifiedHeadline: 'Ya Simplificado',
      alreadySimplifiedBody: 'No quedan pares opuestos positivo/negativo en el área.',
      conceptPopupHeader: 'REGLA CLAVE',
      gotItBtn: 'Entendido',
      targetMatchedHeadline: '¡Objetivo Logrado!',
      praiseLines: [
        '¡Excelente trabajo! Ya puedes ver el modelo objetivo 3D.',
        '¡Perfecto! Tus bloques algebraicos están totalmente equilibrados.',
        '¡Gran razonamiento matemático! Expresión lograda.',
        '¡Muy bien! Todos los términos y signos coinciden.',
      ],
      lookZeroPairsHeadline: 'Busca Pares Nulos',
      lookZeroPairsBody:
        '¡Vas muy bien! Tienes bloques positivos y negativos de la misma forma: los pares opuestos suman cero.',
      checkSignHeadline: 'Revisa los Signos',
      checkSignBody: (shape) =>
        `¡Buen intento! Revisa la polaridad de tus ${shape}. Recuerda que restar invierte el signo.`,
      fullAreaHeadline: 'Piensa en el Área Completa',
      fullAreaBody:
        '¡Buen inicio con las esquinas! Al elevar un binomio al cuadrado, no olvides los rectángulos centrales.',
      almostHeadline: 'Casi Listo — Sigue Explorando',
      almostMismatchBody: (shape) =>
        `¡Vas por buen camino! Revisa con atención la cantidad y signos de tus ${shape}.`,
      almostGenericBody: '¡Sigue comprobando cada grupo de formas con la expresión!',
      shapes: {
        x3: 'cubos x³',
        x2: 'losas cuadradas x²',
        x1: 'barras x',
        c0: 'cubos unidad',
      },
      exercises: [
        {
          title: 'Ejercicio 1 · Suma de Polinomios',
          prompt: 'Combina bloques en tu mesa para resolver:\n(x² + 2x) + (x + 2)',
        },
        {
          title: 'Ejercicio 2 · Restar Términos',
          prompt: 'Partiendo de (2x² + 3x + 1), resta (x² + 2x - 1) en tu mesa.',
        },
        {
          title: 'Ejercicio 3 · Anular Pares Nulos',
          prompt: 'Simplifica (2x² - x² - x + 1 - 1) en tu mesa:\nanula todos los pares opuestos (+ / -) hasta que no quede ninguno y pulsa Comprobar.',
        },
        {
          title: 'Ejercicio 4 · Construye (x + 1)²',
          prompt: 'Construye en 3D la expansión de (x + 1)².',
        },
        {
          title: 'Ejercicio 5 · Restar Polinomios',
          prompt: 'Construye el resultado de (2x² - x + 3) - (x² - 2x + 1) sumando o restando bloques.',
        },
      ],
      rules: {
        likeTerms: {
          title: 'Regla: Términos Semejantes',
          formula: 'm·xⁿ + k·xⁿ = (m + k)·xⁿ',
          explanation:
            'Solo términos con igual variable y exponente se combinan. En 3D, las losas x² no se mezclan con barras x.',
        },
        subtractSign: {
          title: 'Regla: Restar Polinomios',
          formula: 'A - (B - C) = A - B + C',
          explanation:
            'Restar un bloque equivale a sumar su signo opuesto. ¡Cuidado al restar un negativo: vuelve a positivo!',
        },
        zeroPair: {
          title: 'Concepto: Inversos Aditivos',
          formula: '(+xⁿ) + (-xⁿ) = 0',
          explanation:
            'Un bloque positivo y su opuesto negativo del mismo grado se anulan a cero.',
        },
        squareSum: {
          title: 'Producto Notable: Cuadrado de Suma',
          formula: '(x + 1)² = x² + 2x + 1',
          explanation:
            'El cuadrado de un binomio nunca es solo x² + 1: junto a x² y 1², hay dos rectángulos x·1.',
        },
        cubicDegree: {
          title: 'Concepto: Equilibrio por Grado',
          formula: 'P(x) = a·x² + b·x + c',
          explanation:
            'Verifica cada grado por separado: primero los cuadrados x², luego barras x y por último cubos unidad.',
        },
      },
    },
    colocation: {
      header: 'CO-LOCALIZACIÓN WI-FI',
      close: 'Cerrar',
      soloDefault: 'Modo Individual (Conecta por Wi-Fi local para compartir espacio)',
      connecting: 'Conectando al servidor Wi-Fi local…',
      connectedSolo: 'PeerJS P2P Listo · Modo Individual',
      roomStatus: (code, role, count) =>
        `Sala ${code} (${role}) · ${count} visor${count === 1 ? '' : 'es'} enlazado${count === 1 ? '' : 's'}`,
      hostRole: 'ANFITRIÓN',
      guestRole: 'INVITADO',
      questUrlPrefix: 'Enlace Compartido:',
      noOtherRooms: 'Comparte el código de sala para que otros visores se unan.',
      sharingRoom: (code) => `Sala ${code} activa vía P2P. ¡Comparte el código o enlace!`,
      activeRooms: (list) => `Salas detectadas: ${list}`,
      joinRoomBtn: (code, count) => `Unirse a ${code} (${count})`,
      hostSpace: 'Crear Sala',
      leaveRoom: 'Salir',
      joinCode: 'Unirse',
      refresh: 'Actualizar',
      alignMyView: 'Alinear Mi Vista',
      alignAllHeadsets: 'Alinear Todos',
      roomPlaceholder: 'Código (opcional para Crear)',
      creatingRoom: 'Iniciando sala host PeerJS…',
      roomCodeBanner: (code) => `CÓDIGO DE SALA: ${code}`,
      emptyCodeHint: 'Introduce un código (ej. A4B2) o toca una sala activa.',
    },
  },
  fr: {
    nav: {
      theory: '1 · Théorie',
      special: '2 · Identités Remarquables',
      exercise: '3 · Exercices',
      alignView: 'Aligner Vue',
      alignAll: 'Aligner Tous',
      wifiSolo: 'Wi-Fi : Solo',
      wifiConnecting: 'Wi-Fi : …',
      langModalTitle: 'LANGUE D’INTERACTION',
      close: 'Fermer',
    },
    theory: {
      header: 'THÉORIE DES POLYNÔMES',
      mode3D: 'Mode : Modèle 3D',
      mode2D: 'Mode : Graphe 2D',
      prev: 'Préc',
      nextTopic: 'Suivant',
      termX2: 'Terme x² (a)',
      termX1: 'Terme x (b)',
      termC0: 'Constante (c)',
      tiles2DTitle: 'Tuiles Algébriques 2D',
      topics: [
        {
          title: '1. Anatomie d’un Polynôme',
          subtitle: 'Monômes, Coefficients et Degré',
          summary:
            'Un polynôme est une somme de monômes (comme 2x² ou -3x). Chaque terme possède un coefficient et une puissance. Le plus grand exposant donne le degré.',
          keyRule:
            'Forme réduite : ordonner du plus grand exposant au plus petit (x³ -> x² -> x -> constante).',
        },
        {
          title: '2. Termes Semblables',
          subtitle: 'Pourquoi seules les puissances égales s’unissent',
          summary:
            'En 3D, x² est une dalle carrée, x une barre et 1 un cube unité. On combine 2x + 3x = 5x car ils ont exactement la même forme.',
          keyRule:
            'Les termes semblables ont la même puissance : additionnez uniquement leurs coefficients.',
        },
        {
          title: '3. Addition & Soustraction',
          subtitle: 'Paires nulles et inversion de signe',
          summary:
            'Additionner regroupe les formes identiques. Soustraire un polynôme inverse le signe de chaque terme entre parenthèses.',
          keyRule:
            'Paire nulle : (+x) + (-x) = 0. Soustraire (-a) revient à ajouter (+a).',
        },
        {
          title: '4. Produits Géométriques',
          subtitle: 'Aire et volume en algèbre',
          summary:
            'Multiplier deux binômes comme (a + b)(a + b) forme un rectangle ou un cube. Le découper en prismes révèle chaque terme de la formule.',
          keyRule:
            'Aire = largeur × hauteur. Chaque sous-région est un terme du développement.',
        },
      ],
    },
    special: {
      header: 'CONSTRUCTEUR 3D IDENTITÉS',
      lengthA: 'Longueur a',
      lengthB: 'Longueur b',
      explodeView: 'Vue Éclatée',
      autoSnapAll: 'Tout Assembler',
      dragHint: 'Glissez un prisme 3D dans le cadre lumineux pour construire la formule.',
      assembledCount: (c, t) => `Assemblés : ${c} / ${t} pièces`,
      hoverPiece: (l, tag) => `Pièce : ${l} (${tag}) — glissez ou touchez !`,
      snappedPiece: (l, exp) => `${l} fixé dans ${exp} !`,
      placedPiece: (l, tag) => `${l} (${tag}) placé !`,
      completedFormula: (sym, exp) => `Terminé ! ${sym} = ${exp}`,
      formulas: {
        sumSq: {
          name: 'Carré d’une Somme',
          insight:
            'Un carré de côté (a + b) se divise en un carré a², deux rectangles ab et un carré b².',
        },
        diffSq: {
          name: 'Carré d’une Différence',
          insight:
            'Partez de a². Retirer deux bandes a×b soustrait le coin b² deux fois, donc on rajoute +b² !',
        },
        diffOfSq: {
          name: 'Différence de Carrés',
          insight:
            'Un rectangle (a + b) par (a - b) se réarrange en a² privé du petit carré b².',
        },
        sumCube: {
          name: 'Cube d’une Somme',
          insight:
            'Un cube de côté (a + b) se divise en 8 prismes : un a³, trois a²b, trois ab² et un b³.',
        },
      },
    },
    exercise: {
      header: 'ATELIER D’EXERCICES 3D',
      ruleCardBtn: 'Règle',
      demoBtn: 'Démo',
      skipDemoBtn: 'Démarrer Exercice 1',
      demoHeadline: 'Démo Rapide · Ajouter et Soustraire',
      demoSteps: [
        '1. Choisissez "+ Ajouter" et posez les briques positives (x² + 2x).',
        '2. Passez à "- Soustraire" pour poser une brique rose translucide (-x).',
        '3. Les paires opposées (+x) + (-x) s’annulent, laissant x² + x.',
        '4. Appuyez sur "Vérifier" : la réussite révèle la Solution 3D !',
      ],
      targetHiddenNote: 'La Solution 3D Cible apparaîtra une fois l’exercice réussi !',
      addBtn: '+ Ajouter',
      subBtn: '- Soustraire',
      cancelPairsBtn: 'Annuler Paires',
      checkBtn: 'Vérifier',
      resetBtn: 'Réinit.',
      prevBtn: 'Préc',
      nextBtn: 'Suiv',
      workspacePrefix: 'Votre espace :',
      readyHeadline: 'Prêt à Construire',
      readyBody: 'Glissez ou touchez les blocs du plateau pour les ajouter ou soustraire.',
      readyZeroPairBody: 'Touchez un bloc avec son opposé, rapprochez deux blocs opposés ou appuyez sur Annuler Paires.',
      zeroCancelledHeadline: 'Paire Nulle Annulée !',
      zeroCancelledDetail: (sym) => `Bravo ! (+${sym}) + (-${sym}) = 0.`,
      zeroCancelledSimple: 'Les blocs opposés se sont annulés.',
      alreadySimplifiedHeadline: 'Déjà Simplifié',
      alreadySimplifiedBody: 'Aucune paire opposée ne subsiste sur le plateau.',
      conceptPopupHeader: 'RAPPEL DE RÈGLE',
      gotItBtn: 'Compris',
      targetMatchedHeadline: 'Cible Atteinte !',
      praiseLines: [
        'Excellent travail ! La solution 3D cible est maintenant révélée.',
        'Parfait ! Vos blocs algébriques sont parfaitement équilibrés.',
        'Très belle réflexion mathématique !',
        'Bravo ! Tous les termes et signes correspondent.',
      ],
      lookZeroPairsHeadline: 'Repérez les Paires Nulles',
      lookZeroPairsBody:
        'Beau progrès ! Vous avez des blocs positifs et négatifs de même forme — les paires opposées s’annulent.',
      checkSignHeadline: 'Vérifiez le Signe',
      checkSignBody: (shape) =>
        `Bon essai ! Vérifiez la polarité de vos ${shape}. Soustraire inverse le signe.`,
      fullAreaHeadline: 'Pensez à l’Aire Totale',
      fullAreaBody:
        'Bon début sur les coins ! Au carré d’un binôme, n’oubliez pas les rectangles intermédiaires.',
      almostHeadline: 'Presque — Continuez',
      almostMismatchBody: (shape) =>
        `Vous êtes sur la bonne voie ! Revérifiez le nombre et le signe de vos ${shape}.`,
      almostGenericBody: 'Continuez à vérifier chaque groupe de formes !',
      shapes: {
        x3: 'cubes x³',
        x2: 'dalles carrées x²',
        x1: 'barres x',
        c0: 'blocs unités',
      },
      exercises: [
        {
          title: 'Exercice 1 · Somme de Polynômes',
          prompt: 'Assemblez les blocs dans votre espace pour résoudre :\n(x² + 2x) + (x + 2)',
        },
        {
          title: 'Exercice 2 · Soustraction',
          prompt: 'En partant de (2x² + 3x + 1), soustrayez (x² + 2x - 1).',
        },
        {
          title: 'Exercice 3 · Paires Nulles',
          prompt: 'Simplifiez (2x² - x² - x + 1 - 1) sur votre espace :\nannulez chaque paire opposée (+ / -) jusqu’à ce qu’il n’en reste aucune, puis Vérifier.',
        },
        {
          title: 'Exercice 4 · Construire (x + 1)²',
          prompt: 'Construisez en 3D le développement de (x + 1)².',
        },
        {
          title: 'Exercice 5 · Soustraire des Polynômes',
          prompt: 'Construisez (2x² - x + 3) - (x² - 2x + 1) en ajoutant ou soustrayant des blocs 3D.',
        },
      ],
      rules: {
        likeTerms: {
          title: 'Règle : Termes Semblables',
          formula: 'm·xⁿ + k·xⁿ = (m + k)·xⁿ',
          explanation:
            'Seuls les termes de même variable et exposant se combinent. Les dalles x² ne fusionnent jamais avec les barres x.',
        },
        subtractSign: {
          title: 'Règle : Soustraire un Polynôme',
          formula: 'A - (B - C) = A - B + C',
          explanation:
            'Soustraire un bloc revient à ajouter son opposé. Attention : soustraire un négatif donne un positif !',
        },
        zeroPair: {
          title: 'Concept : Paires Nulles',
          formula: '(+xⁿ) + (-xⁿ) = 0',
          explanation:
            'Un bloc positif et son opposé négatif de même degré s’annulent.',
        },
        squareSum: {
          title: 'Identité : Carré d’une Somme',
          formula: '(x + 1)² = x² + 2x + 1',
          explanation:
            'Le carré d’un binôme n’est jamais juste x² + 1 : il comprend aussi deux rectangles x·1.',
        },
        cubicDegree: {
          title: 'Concept : Équilibre par Degré',
          formula: 'P(x) = a·x² + b·x + c',
          explanation:
            'Vérifiez chaque degré séparément : d’abord x², puis x, puis les unités.',
        },
      },
    },
    colocation: {
      header: 'CO-LOCALISATION WI-FI',
      close: 'Fermer',
      soloDefault: 'Mode Solo (Connectez-vous en Wi-Fi local pour partager)',
      connecting: 'Connexion au serveur Wi-Fi local…',
      connectedSolo: 'PeerJS P2P Prêt · Mode Solo',
      roomStatus: (code, role, count) =>
        `Salle ${code} (${role}) · ${count} casque${count === 1 ? '' : 's'} lié${count === 1 ? '' : 's'}`,
      hostRole: 'HÔTE',
      guestRole: 'INVITÉ',
      questUrlPrefix: 'Lien Partagé :',
      noOtherRooms: 'Partagez le code salle pour que d’autres casques rejoignent.',
      sharingRoom: (code) => `Salle ${code} active en P2P. Partagez code ou lien !`,
      activeRooms: (list) => `Salles détectées : ${list}`,
      joinRoomBtn: (code, count) => `Rejoindre ${code} (${count})`,
      hostSpace: 'Créer Salle',
      leaveRoom: 'Quitter',
      joinCode: 'Rejoindre',
      refresh: 'Actualiser',
      alignMyView: 'Aligner Ma Vue',
      alignAllHeadsets: 'Aligner Tous',
      roomPlaceholder: 'Code salle (optionnel pour Hôte)',
      creatingRoom: 'Démarrage salle hôte PeerJS…',
      roomCodeBanner: (code) => `CODE SALLE : ${code}`,
      emptyCodeHint: 'Entrez un code salle (ex. A4B2) ou choisissez une salle active.',
    },
  },
  de: {
    nav: {
      theory: '1 · Theorie',
      special: '2 · Binomische Formeln',
      exercise: '3 · Übungen',
      alignView: 'Ansicht Ausrichten',
      alignAll: 'Alle Ausrichten',
      wifiSolo: 'WLAN: Solo',
      wifiConnecting: 'WLAN: …',
      langModalTitle: 'INTERAKTIONSSPRACHE',
      close: 'Schließen',
    },
    theory: {
      header: 'POLYNOM-THEORIE',
      mode3D: 'Ansicht: 3D-Modell',
      mode2D: 'Ansicht: 2D-Graph',
      prev: 'Zurück',
      nextTopic: 'Nächstes',
      termX2: 'x²-Term (a)',
      termX1: 'x-Term (b)',
      termC0: 'Konstante (c)',
      tiles2DTitle: '2D-Algebra-Kacheln',
      topics: [
        {
          title: '1. Aufbau eines Polynoms',
          subtitle: 'Monome, Koeffizienten & Grad',
          summary:
            'Ein Polynom ist eine Summe von Monomen (wie 2x² oder -3x). Jeder Term hat einen Koeffizienten und eine Potenz. Der höchste Exponent bestimmt den Grad.',
          keyRule:
            'Normalform: nach fallenden Exponenten ordnen (x³ -> x² -> x -> Konstante).',
        },
        {
          title: '2. Gleichartige Terme',
          subtitle: 'Warum nur gleiche Potenzen kombinieren',
          summary:
            'In 3D ist x² eine Quadratplatte, x ein Balken und 1 ein Einheitswürfel. 2x + 3x = 5x funktioniert, weil beide exakt die gleiche Form haben.',
          keyRule:
            'Gleichartige Terme haben identische Potenzen: nur Koeffizienten addieren.',
        },
        {
          title: '3. Addition & Subtraktion',
          subtitle: 'Nullpaare und Vorzeichenwechsel',
          summary:
            'Addition fasst gleiche Formen zusammen. Subtraktion kehrt das Vorzeichen jedes Terms in der Klammer um.',
          keyRule:
            'Nullpaar: (+x) + (-x) = 0. Minus (-a) entspricht Plus (+a).',
        },
        {
          title: '4. Geometrische Produkte',
          subtitle: 'Fläche und Volumen als Algebra',
          summary:
            'Das Produkt (a + b)(a + b) bildet ein Rechteck oder einen Würfel. Die Zerlegung in Teilprismen zeigt jeden Term der Formel!',
          keyRule:
            'Fläche = Breite × Höhe. Jeder Teilbereich ist ein Term des Ergebnisses.',
        },
      ],
    },
    special: {
      header: '3D BINOMISCHE FORMELN',
      lengthA: 'Länge a',
      lengthB: 'Länge b',
      explodeView: 'Explosionsansicht',
      autoSnapAll: 'Alle Einrasten',
      dragHint: 'Ziehe ein 3D-Prisma in den Leuchtrahmen, um die Formel zu bauen.',
      assembledCount: (c, t) => `Zusammengesetzt: ${c} / ${t} Teile`,
      hoverPiece: (l, tag) => `Teil: ${l} (${tag}) — ziehen oder tippen!`,
      snappedPiece: (l, exp) => `${l} in ${exp} eingerastet!`,
      placedPiece: (l, tag) => `${l} (${tag}) platziert!`,
      completedFormula: (sym, exp) => `Fertig! ${sym} = ${exp}`,
      formulas: {
        sumSq: {
          name: '1. Binomische Formel',
          insight:
            'Ein Quadrat der Seite (a + b) zerfällt in ein a²-Quadrat, zwei ab-Rechtecke und ein b²-Quadrat.',
        },
        diffSq: {
          name: '2. Binomische Formel',
          insight:
            'Starte mit a². Zwei a×b-Streifen abziehen nimmt b² doppelt weg — also fügen wir +b² wieder hinzu!',
        },
        diffOfSq: {
          name: '3. Binomische Formel',
          insight:
            'Ein Rechteck (a + b) mal (a - b) lässt sich exakt in a² minus b² umordnen.',
        },
        sumCube: {
          name: 'Kubiksumme (a + b)³',
          insight:
            'Ein Würfel (a + b)³ besteht aus 8 Prismen: einem a³, drei a²b, drei ab² und einem b³.',
        },
      },
    },
    exercise: {
      header: '3D-ÜBUNGSLABOR',
      ruleCardBtn: 'Regel',
      demoBtn: 'Demo',
      skipDemoBtn: 'Übung 1 Starten',
      demoHeadline: 'Kurze Demo · Addieren & Subtrahieren',
      demoSteps: [
        '1. Wähle "+ Addieren" und platziere positive Bausteine (x² + 2x).',
        '2. Wechsle zu "- Subtrahieren" für durchscheinend rosa Minus-Steine (-x).',
        '3. Gegensätze (+x) + (-x) heben sich zu 0 auf, übrig bleibt x² + x.',
        '4. Drücke "Prüfen": Nach Lösung erscheint das 3D-Zielmodell!',
      ],
      targetHiddenNote: 'Das 3D-Zielmodell wird erst nach Lösung der Aufgabe enthüllt!',
      addBtn: '+ Addieren',
      subBtn: '- Subtrahieren',
      cancelPairsBtn: 'Paare Kürzen',
      checkBtn: 'Prüfen',
      resetBtn: 'Reset',
      prevBtn: 'Zurück',
      nextBtn: 'Weiter',
      workspacePrefix: 'Dein Bereich:',
      readyHeadline: 'Bereit zum Bauen',
      readyBody: 'Ziehe oder tippe Blöcke aus der Ablage, um sie zu addieren oder subtrahieren.',
      readyZeroPairBody: 'Tippe einen Block mit Gegenteil an, ziehe Gegensätze zusammen oder drücke Paare Kürzen.',
      zeroCancelledHeadline: 'Nullpaar Gelöscht!',
      zeroCancelledDetail: (sym) => `Super! (+${sym}) + (-${sym}) = 0.`,
      zeroCancelledSimple: 'Gegensätzliche Blöcke haben sich aufgehoben.',
      alreadySimplifiedHeadline: 'Bereits Vereinfacht',
      alreadySimplifiedBody: 'Keine gegensätzlichen Paare mehr vorhanden.',
      conceptPopupHeader: 'REGEL-HINWEIS',
      gotItBtn: 'Verstanden',
      targetMatchedHeadline: 'Ziel Erreicht!',
      praiseLines: [
        'Hervorragend! Das 3D-Zielmodell ist jetzt sichtbar.',
        'Volltreffer! Deine Algebra-Blöcke sind im Gleichgewicht.',
        'Starkes mathematisches Denken!',
        'Ausgezeichnet! Alle Terme und Vorzeichen stimmen.',
      ],
      lookZeroPairsHeadline: 'Suche nach Nullpaaren',
      lookZeroPairsBody:
        'Guter Fortschritt! Du hast positive und negative Blöcke derselben Form — Gegensätze heben sich auf.',
      checkSignHeadline: 'Vorzeichen Prüfen',
      checkSignBody: (shape) =>
        `Guter Versuch! Prüfe die Vorzeichen deiner ${shape}. Subtraktion kehrt Vorzeichen um.`,
      fullAreaHeadline: 'An die Gesamtfläche Denken',
      fullAreaBody:
        'Guter Start bei den Ecken! Vergiss beim Quadrieren eines Binoms nicht die mittleren Rechtecke.',
      almostHeadline: 'Fast Geschafft — Weiter so',
      almostMismatchBody: (shape) =>
        `Du bist auf dem richtigen Weg! Prüfe Anzahl und Vorzeichen deiner ${shape} genau.`,
      almostGenericBody: 'Prüfe jede Formgruppe gegen den Aufgaben-Term!',
      shapes: {
        x3: 'x³-Würfel',
        x2: 'x²-Quadratplatten',
        x1: 'x-Balken',
        c0: 'Einheitswürfel',
      },
      exercises: [
        {
          title: 'Übung 1 · Polynom-Summe',
          prompt: 'Kombiniere Blöcke in deinem Bereich für:\n(x² + 2x) + (x + 2)',
        },
        {
          title: 'Übung 2 · Terme Subtrahieren',
          prompt: 'Starte bei (2x² + 3x + 1) und subtrahiere (x² + 2x - 1).',
        },
        {
          title: 'Übung 3 · Nullpaare Kürzen',
          prompt: 'Vereinfache (2x² - x² - x + 1 - 1) auf deinem Bereich:\nkürze jedes gegensätzliche (+ / -)-Paar bis keins übrig ist, dann Prüfen.',
        },
        {
          title: 'Übung 4 · Baue (x + 1)²',
          prompt: 'Baue die Erweiterung von (x + 1)² in 3D.',
        },
        {
          title: 'Übung 5 · Polynome Subtrahieren',
          prompt: 'Bilde (2x² - x + 3) - (x² - 2x + 1) durch Addieren oder Subtrahieren von 3D-Blöcken.',
        },
      ],
      rules: {
        likeTerms: {
          title: 'Regel: Gleichartige Terme',
          formula: 'm·xⁿ + k·xⁿ = (m + k)·xⁿ',
          explanation:
            'Nur Terme mit gleicher Variable und Potenz lassen sich verbinden. x²-Platten verschmelzen nie mit x-Balken.',
        },
        subtractSign: {
          title: 'Regel: Polynome Subtrahieren',
          formula: 'A - (B - C) = A - B + C',
          explanation:
            'Subtrahieren entspricht dem Addieren des Gegenteils. Minus mal Minus ergibt Plus!',
        },
        zeroPair: {
          title: 'Konzept: Nullpaare',
          formula: '(+xⁿ) + (-xⁿ) = 0',
          explanation:
            'Ein positiver Block und sein negatives Gegenstück gleichen Grades ergeben zusammen Null.',
        },
        squareSum: {
          title: 'Formel: Quadrat einer Summe',
          formula: '(x + 1)² = x² + 2x + 1',
          explanation:
            'Das Quadrat eines Binoms ist nie nur x² + 1: Es enthält auch zwei Rechtecke x·1.',
        },
        cubicDegree: {
          title: 'Konzept: Grad-Abgleich',
          formula: 'P(x) = a·x² + b·x + c',
          explanation:
            'Prüfe jeden Grad einzeln: erst x²-Platten, dann x-Balken, dann Einheitswürfel.',
        },
      },
    },
    colocation: {
      header: 'WLAN CO-LOCATION',
      close: 'Schließen',
      soloDefault: 'Solo-Modus (Über lokales WLAN verbinden)',
      connecting: 'Verbinde mit lokalem WLAN-Server…',
      connectedSolo: 'PeerJS P2P Bereit · Solo-Modus',
      roomStatus: (code, role, count) =>
        `Raum ${code} (${role}) · ${count} Headset${count === 1 ? '' : 's'} verbunden`,
      hostRole: 'HOST',
      guestRole: 'GAST',
      questUrlPrefix: 'Teilen-Link:',
      noOtherRooms: 'Teile den Raumcode, damit andere Headsets beitreten können.',
      sharingRoom: (code) => `Raum ${code} aktiv über P2P. Code oder Link teilen!`,
      activeRooms: (list) => `Gefundene Räume: ${list}`,
      joinRoomBtn: (code, count) => `Raum ${code} beitreten (${count})`,
      hostSpace: 'Raum Hosten',
      leaveRoom: 'Verlassen',
      joinCode: 'Beitreten',
      refresh: 'Aktualisieren',
      alignMyView: 'Meine Ansicht',
      alignAllHeadsets: 'Alle Ausrichten',
      roomPlaceholder: 'Raumcode (optional für Host)',
      creatingRoom: 'Starte PeerJS-Hostraum…',
      roomCodeBanner: (code) => `RAUMCODE: ${code}`,
      emptyCodeHint: 'Gib einen Raumcode ein (z.B. A4B2) oder wähle einen aktiven Raum.',
    },
  },
  pt: {
    nav: {
      theory: '1 · Teoria',
      special: '2 · Produtos Notáveis',
      exercise: '3 · Exercícios',
      alignView: 'Alinhar Vista',
      alignAll: 'Alinhar Todos',
      wifiSolo: 'Wi-Fi: Solo',
      wifiConnecting: 'Wi-Fi: …',
      langModalTitle: 'IDIOMA DE INTERAÇÃO',
      close: 'Fechar',
    },
    theory: {
      header: 'TEORIA DOS POLINÔMIOS',
      mode3D: 'Modo: Modelo 3D',
      mode2D: 'Modo: Gráfico 2D',
      prev: 'Ant',
      nextTopic: 'Próximo',
      termX2: 'Termo x² (a)',
      termX1: 'Termo x (b)',
      termC0: 'Constante (c)',
      tiles2DTitle: 'Blocos Algébricos 2D',
      topics: [
        {
          title: '1. Anatomia do Polinômio',
          subtitle: 'Monômios, Coeficientes e Grau',
          summary:
            'Um polinômio é a soma de monômios (como 2x² ou -3x). Cada termo tem coeficiente e potência. O maior expoente define o grau.',
          keyRule:
            'Forma padrão: ordene do maior expoente para o menor (x³ -> x² -> x -> constante).',
        },
        {
          title: '2. Termos Semelhantes',
          subtitle: 'Por que apenas potências iguais somam',
          summary:
            'Em 3D, x² é uma placa quadrada, x uma barra e 1 um cubo unitário. Você une 2x + 3x = 5x porque têm exatamente a mesma forma.',
          keyRule:
            'Termos semelhantes têm mesma potência: some ou subtraia apenas os coeficientes.',
        },
        {
          title: '3. Soma e Subtração',
          subtitle: 'Pares nulos e troca de sinal',
          summary:
            'Somar agrupa formas iguais. Subtrair um polinômio inverte o sinal de cada termo nos parênteses.',
          keyRule:
            'Par nulo: (+x) + (-x) = 0. Subtrair (-a) equivale a somar (+a).',
        },
        {
          title: '4. Produtos Geométricos',
          subtitle: 'Área e volume como álgebra',
          summary:
            'Multiplicar dois binômios como (a + b)(a + b) cria um retângulo ou cubo. Dividi-lo em prismas revela cada termo da fórmula!',
          keyRule:
            'Área = largura × altura. Cada sub-região é um termo do polinômio expandido.',
        },
      ],
    },
    special: {
      header: 'CONSTRUTOR 3D PRODUTOS NOTÁVEIS',
      lengthA: 'Comprimento a',
      lengthB: 'Comprimento b',
      explodeView: 'Vista Explodida',
      autoSnapAll: 'Encaixar Tudo',
      dragHint: 'Arraste qualquer prisma 3D para a moldura luminosa para montar a fórmula.',
      assembledCount: (c, t) => `Montados: ${c} / ${t} peças`,
      hoverPiece: (l, tag) => `Peça: ${l} (${tag}) — arraste ou toque!`,
      snappedPiece: (l, exp) => `Encaixou ${l} em ${exp}!`,
      placedPiece: (l, tag) => `Colocou ${l} (${tag})!`,
      completedFormula: (sym, exp) => `Completo! ${sym} = ${exp}`,
      formulas: {
        sumSq: {
          name: 'Quadrado da Soma',
          insight:
            'Um quadrado de lado (a + b) divide-se em um quadrado a², dois retângulos ab e um quadrado b².',
        },
        diffSq: {
          name: 'Quadrado da Diferença',
          insight:
            'Comece com a². Remover duas faixas a×b subtrai o canto b² duas vezes, então somamos +b² de volta!',
        },
        diffOfSq: {
          name: 'Diferença de Quadrados',
          insight:
            'Um retângulo (a + b) por (a - b) reorganiza-se em a² menos o quadrado b².',
        },
        sumCube: {
          name: 'Cubo da Soma',
          insight:
            'Um cubo de lado (a + b) divide-se em 8 prismas: um a³, três a²b, três ab² e um b³.',
        },
      },
    },
    exercise: {
      header: 'LABORATÓRIO DE PRÁTICA 3D',
      ruleCardBtn: 'Regra',
      demoBtn: 'Demo',
      skipDemoBtn: 'Iniciar Exercício 1',
      demoHeadline: 'Demo Rápida · Somar e Subtrair',
      demoSteps: [
        '1. Selecione "+ Somar" e coloque blocos positivos sólidos (x² + 2x).',
        '2. Mude para "- Subtrair" para adicionar blocos rosas translúcidos (-x).',
        '3. Pares opostos (+x) + (-x) anulam-se em 0, restando x² + x.',
        '4. Toque em "Verificar" — ao acertar, a Solução 3D é revelada!',
      ],
      targetHiddenNote: 'A Solução 3D Alvo é revelada quando você resolve o exercício!',
      addBtn: '+ Somar',
      subBtn: '- Subtrair',
      cancelPairsBtn: 'Anular Pares',
      checkBtn: 'Verificar',
      resetBtn: 'Reiniciar',
      prevBtn: 'Ant',
      nextBtn: 'Próx',
      workspacePrefix: 'Seu espaço:',
      readyHeadline: 'Pronto para Construir',
      readyBody: 'Arraste ou toque nos blocos da bandeja para somar ou subtrair na bancada.',
      readyZeroPairBody: 'Toque num bloco com o seu oposto, junte blocos opostos ou prima Anular Pares.',
      zeroCancelledHeadline: 'Par Nulo Anulado!',
      zeroCancelledDetail: (sym) => `Muito bem! (+${sym}) + (-${sym}) = 0.`,
      zeroCancelledSimple: 'Blocos opostos anularam-se, restando apenas termos semelhantes.',
      alreadySimplifiedHeadline: 'Já Simplificado',
      alreadySimplifiedBody: 'Não há mais pares opostos positivo/negativo na bancada.',
      conceptPopupHeader: 'CARTÃO DE REGRA',
      gotItBtn: 'Entendi',
      targetMatchedHeadline: 'Alvo Atingido!',
      praiseLines: [
        'Brilhante! O modelo 3D alvo foi revelado.',
        'Na mosca! Seus blocos algébricos estão equilibrados.',
        'Ótimo raciocínio matemático!',
        'Excelente! Todos os termos e sinais combinam.',
      ],
      lookZeroPairsHeadline: 'Procure Pares Nulos',
      lookZeroPairsBody:
        'Bom progresso! Note que há blocos positivos e negativos da mesma forma — pares opostos somam zero.',
      checkSignHeadline: 'Confira os Sinais',
      checkSignBody: (shape) =>
        `Boa tentativa! Confira o sinal dos seus ${shape}. Subtrair inverte o sinal.`,
      fullAreaHeadline: 'Pense na Área Total',
      fullAreaBody:
        'Bom começo nos cantos! Ao elevar um binômio ao quadrado, não esqueça os retângulos centrais.',
      almostHeadline: 'Quase Lá — Continue',
      almostMismatchBody: (shape) =>
        `Você está no caminho certo! Revise com atenção a quantidade e os sinais dos seus ${shape}.`,
      almostGenericBody: 'Continue verificando cada grupo de formas!',
      shapes: {
        x3: 'cubos x³',
        x2: 'placas quadradas x²',
        x1: 'barras x',
        c0: 'blocos unidade',
      },
      exercises: [
        {
          title: 'Exercício 1 · Soma de Polinômios',
          prompt: 'Combine blocos na bancada para resolver:\n(x² + 2x) + (x + 2)',
        },
        {
          title: 'Exercício 2 · Subtrair Termos',
          prompt: 'Partindo de (2x² + 3x + 1), subtraia (x² + 2x - 1) na bancada.',
        },
        {
          title: 'Exercício 3 · Anular Pares Nulos',
          prompt: 'Simplifique (2x² - x² - x + 1 - 1) na bancada:\nanule todos os pares opostos (+ / -) até não restar nenhum e prima Verificar.',
        },
        {
          title: 'Exercício 4 · Construa (x + 1)²',
          prompt: 'Construa em 3D a expansão de (x + 1)².',
        },
        {
          title: 'Exercício 5 · Subtrair Polinômios',
          prompt: 'Monte o resultado de (2x² - x + 3) - (x² - 2x + 1) somando ou subtraindo blocos 3D.',
        },
      ],
      rules: {
        likeTerms: {
          title: 'Regra: Termos Semelhantes',
          formula: 'm·xⁿ + k·xⁿ = (m + k)·xⁿ',
          explanation:
            'Apenas termos com a mesma variável e expoente combinam. Placas x² nunca se juntam com barras x.',
        },
        subtractSign: {
          title: 'Regra: Subtrair Polinômios',
          formula: 'A - (B - C) = A - B + C',
          explanation:
            'Subtrair um bloco equivale a somar o oposto. Menos com menos volta a ser mais!',
        },
        zeroPair: {
          title: 'Conceito: Pares Nulos',
          formula: '(+xⁿ) + (-xⁿ) = 0',
          explanation:
            'Um bloco positivo e seu oposto negativo do mesmo grau anulam-se em zero.',
        },
        squareSum: {
          title: 'Produto Notável: Quadrado da Soma',
          formula: '(x + 1)² = x² + 2x + 1',
          explanation:
            'O quadrado de um binômio nunca é só x² + 1: inclui também dois retângulos x·1.',
        },
        cubicDegree: {
          title: 'Conceito: Equilíbrio por Grau',
          formula: 'P(x) = a·x² + b·x + c',
          explanation:
            'Confira cada grau separadamente: primeiro x², depois x e por último unidades.',
        },
      },
    },
    colocation: {
      header: 'CO-LOCALIZAÇÃO WI-FI',
      close: 'Fechar',
      soloDefault: 'Modo Solo (Conecte-se ao Wi-Fi local para compartilhar)',
      connecting: 'Conectando ao servidor Wi-Fi local…',
      connectedSolo: 'PeerJS P2P Pronto · Modo Solo',
      roomStatus: (code, role, count) =>
        `Sala ${code} (${role}) · ${count} visor${count === 1 ? '' : 'es'} ligado${count === 1 ? '' : 's'}`,
      hostRole: 'ANFITRIÃO',
      guestRole: 'CONVIDADO',
      questUrlPrefix: 'Link de Partilha:',
      noOtherRooms: 'Partilhe o código da sala para outros visores entrarem.',
      sharingRoom: (code) => `Sala ${code} ativa em P2P. Partilhe código ou link!`,
      activeRooms: (list) => `Salas encontradas: ${list}`,
      joinRoomBtn: (code, count) => `Entrar em ${code} (${count})`,
      hostSpace: 'Hospedar Sala',
      leaveRoom: 'Sair',
      joinCode: 'Entrar Código',
      refresh: 'Atualizar',
      alignMyView: 'Alinhar Minha Vista',
      alignAllHeadsets: 'Alinhar Todos',
      roomPlaceholder: 'Código da sala (opcional p/ Host)',
      creatingRoom: 'Iniciando sala host PeerJS…',
      roomCodeBanner: (code) => `CÓDIGO DA SALA: ${code}`,
      emptyCodeHint: 'Digite um código (ex. A4B2) ou toque em uma sala ativa.',
    },
  },
};

export function getBundle(lang: LanguageCode): TranslationBundle {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}
