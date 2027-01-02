/* ============================================================
   ScaleTune — reference drone, scales & arpeggios
   Pitches are handled as absolute semitone numbers throughout:
   semitone = pitchClassIndex + octave*12   (C4 = 48+... see midi())
   This is what lets a scale span several octaves; the old
   pitch-class-keyed map could not represent C3 and C4 at once.
   ============================================================ */

/* ---------- language ----------
   English is not a pack: it is the text in the file, written where it is used.
   Every other language is a file of its own, fetched the first time it is
   chosen and then held by the service worker, so the app stays the size it was
   for anyone reading it in English and works offline in any language once seen.

   Nothing is glued together from words. A sentence with a number in it is one
   whole sentence with a hole in it — '{n} beats per bar' — because where the
   number goes, and what the noun does around it, is a fact about the language
   and not about the app. Languages that count in more than two ways say so in
   PLURALS; a key whose English is an object has one form per category. */
const LANGS=[
  {code:'en',label:'English',   notes:'letters'},
  {code:'pt',label:'Português', notes:'solfege'},
  {code:'es',label:'Español',   notes:'solfege'},
  {code:'it',label:'Italiano',  notes:'solfege'},
  {code:'fr',label:'Français',  notes:'solfege'},
  {code:'de',label:'Deutsch',   notes:'german'},
  {code:'ru',label:'Русский',   notes:'letters'},
  {code:'zh',label:'中文',       notes:'letters'},
];
const PLURALS={
  en:n=>n===1?'one':'other',
  pt:n=>n===1?'one':'other',
  es:n=>n===1?'one':'other',
  it:n=>n===1?'one':'other',
  de:n=>n===1?'one':'other',
  fr:n=>(n===0||n===1)?'one':'other',
  zh:()=>'other',
  ru:n=>{
    const m10=n%10,m100=n%100;
    if(m10===1&&m100!==11)return 'one';
    if(m10>=2&&m10<=4&&(m100<12||m100>14))return 'few';
    return 'many';
  },
};
let LANG='en', PACK=null;
function pluralOf(n){return (PLURALS[LANG]||PLURALS.en)(Math.abs(Number(n)||0));}
/* key: what the translators file it under. en: the English, written here so the
   source language is never a second copy that can drift. vars: the holes. */
function tr(key,en,vars){
  let v=(PACK&&PACK[key]!=null)?PACK[key]:en;
  if(v&&typeof v==='object')v=v[pluralOf(vars&&vars.n)]||v.other||v.one||'';
  if(v==null)v='';
  return String(v).replace(/\{(\w+)\}/g,(m,k)=>(vars&&vars[k]!=null)?vars[k]:m);
}

/* A name that is also a key. The scale a player picks is stored as "Ionian" and
   written into the study list as "Ionian" whatever language is on the screen —
   what changes is only how it is read out. Every such table keeps its English
   as the fallback, so an untranslated entry reads in English rather than
   vanishing. */
function lab(ns,key,en){return tr(ns+'.'+key,en!=null?en:key);}
function scaleLabel(n){return lab('scale',n);}
// a study-list entry reads as whatever kind it is, not as the mode you are in
function itemLabel(it){return it&&it.kind==='chord'?chordLabel(it.name):scaleLabel(it&&it.name);}
function chordLabel(n){return lab('chord',n);}
function timbreLabel(k){const x=TIMBRES.find(v=>v.k===k);return lab('timbre',k,x?x.label:k);}
function dirLabel(k){const x=DIRECTIONS.find(v=>v.k===k);return lab('dir',k,x?x.label:k);}
function subdivLabel(k){const x=SUBDIVS.find(v=>v.k===k);return lab('subdiv',String(k),x?x.label:String(k));}
function grooveLabel(k){const g=GROOVES[k];return lab('groove',k,g?g.label:k);}
function mixLabel(k){const v=MIX_VOICES.find(v=>v[0]===k);return lab('drum',k,v?v[1]:k);}

const NOTES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const OCT_MIN=1,OCT_MAX=6;

/* The tuck under the T, measured rather than guessed: how far the crossbar
   reaches is a property of whichever face the device turns out to have, and the
   list runs from Optima to whatever the system calls sans-serif. Both pairs are
   drawn at the wordmark's own proportions, the white between them is measured
   row by row across the x-height — where the lowercase is, which is the only
   place the gap is read from — and the tuck is the one that makes the two
   averages meet. Silently leaves the CSS default if anything is missing. */
function tuckWordmark(){
  try{
    const h=document.querySelector('h1.wordmark');if(!h)return;
    const fam=getComputedStyle(h).fontFamily;
    const CAP=160,BODY=CAP/1.65,LS=0.015*BODY,W=1400,H=460,BASE=340;
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;
    const c=cv.getContext('2d');if(!c)return;
    c.textBaseline='alphabetic';
    c.font='400 '+BODY+'px '+fam;
    const xh=c.measureText('u').actualBoundingBoxAscent;
    if(!xh)return;                      // no ink metrics: leave the default
    const meanGap=(a,b,kern)=>{
      c.clearRect(0,0,W,H);c.fillStyle='#fff';
      c.font='400 '+CAP+'px '+fam;
      c.fillText(a,80,BASE);
      const adv=c.measureText(a).width;
      c.font='400 '+BODY+'px '+fam;
      c.fillText(b,80+adv+LS+kern,BASE);
      const d=c.getImageData(0,0,W,H).data;
      let sum=0,n=0;
      for(let y=Math.round(BASE-xh);y<BASE;y++){
        let best=0,lastEnd=-1,inRun=false;
        for(let x=0;x<W;x++){
          const on=d[(y*W+x)*4+3]>40;
          if(on&&!inRun){if(lastEnd>=0)best=Math.max(best,x-lastEnd);inRun=true;}
          else if(!on&&inRun){lastEnd=x;inRun=false;}
        }
        if(best>0){sum+=best;n++;}
      }
      return n?sum/n:null;
    };
    const want=meanGap('S','c',0);
    if(!want)return;
    let best=null;
    for(let k=0;k>=-0.30*CAP;k-=0.5){
      const g=meanGap('T','u',k);
      if(g==null)continue;
      if(!best||Math.abs(g-want)<Math.abs(best.g-want))best={k,g};
    }
    if(!best||best.k>0)return;
    const em=best.k/CAP;
    if(em<-0.30)return;                 // nothing sane asks for more than that
    h.style.setProperty('--tuck',em.toFixed(4)+'em');
  }catch(e){}
}

/* ---------- enharmonic spelling ----------
   A 7-note scale must use each letter A-G exactly once; the accidental then
   follows from the letter. That rule — not a sharp/flat preference — is what
   makes Db major read "Db Eb F Gb Ab Bb C" instead of the letter-repeating
   "C# D# F F# G# A# C". Chords stack in thirds, so they step two letters at a
   time, which is what gives a diminished 7th its double-flat 7.            */
const LETTERS=['C','D','E','F','G','A','B'];
const NATURAL=[0,2,4,5,7,9,11];

/* ---------- how a note reads ----------
   The spelling engine works in letter indices and accidentals, so what a note
   is called on the screen is a separate question from what it is: the same
   seventh degree is B, Si or H depending only on who is reading. Every name
   that reaches the screen is built here from (letterIdx, acc), never from a
   stored string, so one choice changes all of them at once.

   German is not just a different alphabet. Its seventh letter is H, and the
   note a semitone below it is not "H flat" but B — a name of its own, which is
   why the flat sign disappears there. */
const GERMAN_LETTERS=['C','D','E','F','G','A','H'];
/* German does not sign a note, it renames it: the sharp is the suffix -is and
   the flat -es, contracted where the mouth wants it (A->As, E->Es) and replaced
   outright at the seventh, where H a semitone down is B. Half of this — H with
   a flat sign beside it — would be a language no one writes. */
function germanNote(l,a){
  const base=GERMAN_LETTERS[l];
  if(a===0)return base;
  if(a>0)return base+'is'.repeat(a);
  if(l===6)return a===-1?'B':'Heses';       // H, B, then the double flat spelled out
  if(l===2||l===5)return base+'s'+'es'.repeat(-a-1);   // Es, Eses · As, Ases
  return base+'es'.repeat(-a);
}
const NOTE_STYLES={
  letters:{label:'A B C', words:['C','D','E','F','G','A','B']},
  solfege:{label:'Do Re Mi', words:['Do','Re','Mi','Fa','Sol','La','Si']},
  german: {label:'Cis Des H', words:GERMAN_LETTERS, special:germanNote},
};
/* Fixed do is not spelled the same everywhere it is used: Portuguese writes
   Dó Ré Mi Fá Sol Lá Si, French Do Ré Mi, Italian and Spanish no accents at
   all. The seven words come from the language, so the style stays one choice
   and reads right in each. */
function solfegeWords(){
  const w=tr('notes.solfege.words','Do Re Mi Fa Sol La Si').split(/\s+/);
  return w.length===7?w:NOTE_STYLES.solfege.words;
}
function noteStyle(){return NOTE_STYLES[state&&state.noteNames]||NOTE_STYLES.letters;}
function noteStyleLabel(k){
  return k==='solfege'?solfegeWords().slice(0,3).join(' ')
       : tr('notes.style.'+k,NOTE_STYLES[k].label);
}
function noteText(letterIdx,acc){
  const st=noteStyle();
  const sp=st.special&&st.special(letterIdx,acc);
  const words=(state&&state.noteNames==='solfege')?solfegeWords():st.words;
  return sp!=null?sp:words[letterIdx]+accStr(acc);
}
function spelledText(e){return e?noteText(e.letterIdx,e.acc):'';}

function accStr(a){return a<0?'b'.repeat(-a):(a>0?'#'.repeat(a):'');}
// nearest signed distance from a letter's natural pitch, in [-6,5]
function accOf(pc,letterIdx){return((pc-NATURAL[letterIdx]+18)%12)-6;}

/* Returns {names:[...], letters:[...], accs:[...]} spelled from the root.
   letterStep is 1 for scales (stepwise), 2 for chords (stacked thirds) — or an
   array of letter offsets, one per interval, for a scale whose steps are not
   even. A pentatonic is such a scale: it is a seven-letter scale with two
   letters left out, and stepping one letter at a time through five notes spelled
   C minor pentatonic "Dbb Eb F G A#". */
function spell(rootPc,intervals,letterStep){
  const plan=Array.isArray(letterStep)?letterStep:null;
  let best=null;
  for(let li=0;li<7;li++){
    const rootAcc=accOf(rootPc,li);
    if(Math.abs(rootAcc)>2)continue;
    let cost=0,ok=true;
    const names=[],letters=[],accs=[];
    for(let i=0;i<intervals.length;i++){
      const l=(li+(plan?plan[i]:letterStep*i))%7;
      const a=accOf((rootPc+intervals[i])%12,l);
      if(Math.abs(a)>2){ok=false;break;}
      cost+=a*a;                      // squared: double accidentals hurt a lot
      names.push(LETTERS[l]+accStr(a));letters.push(l);accs.push(a);
    }
    if(!ok)continue;
    const cand={cost,names,letters,accs,rootAccAbs:Math.abs(rootAcc),rootAcc};
    if(!best
      ||cand.rootAccAbs<best.rootAccAbs                                   // spell the root plainly first
      ||(cand.rootAccAbs===best.rootAccAbs&&cand.cost<best.cost)          // then fewest accidentals overall
      ||(cand.rootAccAbs===best.rootAccAbs&&cand.cost===best.cost&&cand.rootAcc>best.rootAcc)) // dead heats -> sharps (F#, not Gb)
      best=cand;
  }
  return best;
}

// Octave number follows the LETTER, so Cb4 sits just under C4 even though it
// sounds as B3.
function octForSpelled(sem,letterIdx,acc){return(sem-acc-NATURAL[letterIdx])/12;}
const SPANS=[1,2,3];
const ROOT_OCTS=[1,2,3,4,5];
const DIRECTIONS=[{k:'up',label:'Up'},{k:'down',label:'Down'},
                  {k:'updown',label:'Up-Down'},{k:'downup',label:'Down-Up'}];

const SCALES={
  gregorian:{
    'Ionian':[0,2,4,5,7,9,11],
    'Dorian':[0,2,3,5,7,9,10],
    'Phrygian':[0,1,3,5,7,8,10],
    'Lydian':[0,2,4,6,7,9,11],
    'Mixolydian':[0,2,4,5,7,9,10],
    'Aeolian':[0,2,3,5,7,8,10],
    'Locrian':[0,1,3,5,6,8,10],
  },
  melodic:{
    'Melodic Minor':[0,2,3,5,7,9,11],
    'Dorian b2':[0,1,3,5,7,9,10],
    'Lydian Augmented':[0,2,4,6,8,9,11],
    'Lydian Dominant':[0,2,4,6,7,9,10],
    'Mixolydian b6':[0,2,4,5,7,8,10],
    'Locrian nat2':[0,2,3,5,6,8,10],
    'Altered':[0,1,3,4,6,8,10],
  },
  harmonic:{
    'Harmonic Minor':[0,2,3,5,7,8,11],
    'Locrian nat6':[0,1,3,5,6,9,10],
    'Ionian Augmented':[0,2,4,5,8,9,11],
    'Dorian #4':[0,2,3,6,7,9,10],
    'Phrygian Dominant':[0,1,4,5,7,8,10],
    'Lydian #2':[0,3,4,6,7,9,11],
    'Ultra Locrian':[0,1,3,4,6,8,9],
  },
  /* Five notes, and the note that is missing is the point: no fourth in the
     major, no second in the minor, so nothing in either one leans anywhere. The
     blue note is added rather than built in, because a pentatonic and a blues
     scale are the same shape with one note between two of its steps — the flat
     third over the major, the flat fifth over the minor. */
  pentatonic:{
    'Major Pentatonic':[0,2,4,7,9],
    'Minor Pentatonic':[0,3,5,7,10],
  },
  /* Scales that do not have seven notes and do not repeat at the octave the way
     the others do. The whole tone has six and no semitone anywhere, so every
     note could be the tonic; the two diminished scales have eight and alternate
     their steps — whole-half is the classical one, half-whole the one played
     over a dominant; the chromatic has all twelve and is a scale only in the
     sense that it is what you practise when you practise everything. */
  symmetric:{
    'Whole Tone':[0,2,4,6,8,10],
    'Diminished W-H':[0,2,3,5,6,8,9,11],
    'Diminished H-W':[0,1,3,4,6,7,9,10],
    'Chromatic':[0,1,2,3,4,5,6,7,8,9,10,11],
  },
  // Modes of the harmonic major, verified as rotations of [0,2,4,5,7,8,11].
  // Natural Minor was dropped: it is note-for-note the Aeolian already listed.
  harmonicMajor:{
    'Harmonic Major':[0,2,4,5,7,8,11],
    'Dorian b5':[0,2,3,5,6,9,10],
    'Phrygian b4':[0,1,3,4,7,8,10],
    'Lydian b3':[0,2,3,6,7,9,11],
    'Mixolydian b2':[0,1,4,5,7,9,10],
    'Lydian Aug #2':[0,3,4,6,8,9,11],
    'Locrian bb7':[0,1,3,5,6,8,9],
  }
};

/* A pentatonic's letters, as degrees of the scale it comes from: the major
   pentatonic is a major scale without its fourth and seventh, the minor is a
   natural minor without its second and sixth. The blue note borrows the letter
   of the note it sits under — a flat third shares its letter with the third, a
   flat fifth with the fifth — which is exactly how the blues scale is written:
   A C D Eb E G. */
const LETTER_PLANS={
  'Major Pentatonic':{plain:[0,1,2,4,5],blue:[0,1,2,2,4,5]},
  'Minor Pentatonic':{plain:[0,2,3,4,6],blue:[0,2,3,4,4,6]},
};
/* Seven letters and not seven notes, so the rule that each letter is used once
   cannot hold. Six notes leave a letter out; eight and twelve use one twice.
   Written the way players write them: the whole tone as C D E F# G# A#, the
   diminished without the double flat that strict spelling would force, the
   chromatic sharp going up because that is how a rising chromatic is read. */
const SYMMETRIC_PLANS={
  'Whole Tone':      [0,1,2,3,4,5],
  'Diminished W-H':  [0,1,2,3,4,5,5,6],
  'Diminished H-W':  [0,1,2,2,4,4,5,6],
  'Chromatic':       [0,0,1,1,2,3,3,4,4,5,5,6],
};
function letterPlanFor(group,name){
  if(group==='symmetric')return SYMMETRIC_PLANS[name]||null;
  const p=LETTER_PLANS[name];
  if(!p||group!=='pentatonic')return null;
  return (state.blueNotes&&BLUE_NOTE[name]!=null)?p.blue:p.plain;
}
// The letter walk for whatever is selected: thirds for a chord, steps for a
// scale, and a plan of its own for a pentatonic.
function letterWalk(){
  if(playingKind()==='chord')return 2;      // a chord steps two letters at a time
  return letterPlanFor(state.scaleGroup,state.scaleName)||1;
}

/* Which semitone the blue note is, per pentatonic. Major plus a flat third is
   the major blues scale; minor plus a flat fifth is the one everybody means by
   "the blues scale". */
const BLUE_NOTE={'Major Pentatonic':3,'Minor Pentatonic':6};

const CHORDS={
  triad:{
    'Major':[0,4,7],
    'Minor':[0,3,7],
    'Augmented':[0,4,8],
    'Diminished':[0,3,6],
  },
  seventh:{
    'Major 7':[0,4,7,11],
    'Minor 7':[0,3,7,10],
    'Dominant 7':[0,4,7,10],
    'Minor-Major 7':[0,3,7,11],
    'Aug Major 7':[0,4,8,11],
    'Augmented 7':[0,4,8,10],
    'Diminished 7':[0,3,6,9],
    'Half-Dim 7':[0,3,6,10],
  }
};

/* ---------- extensions, for the ear ----------
   One at a time, and only where it does not fight what is under it: no natural
   eleventh over a major third, no thirteenth over a raised or flattened fifth,
   and never a note the chord already has. The numbers are what a musician writes, and the
   semitones are an octave above the degree — an extension is heard above the
   chord, not inside it. */
const EAR_EXTS=[[9,14],[11,17],[13,21]];
function earExtensoesDe(notas){
  const pcs=(notas||[]).map(function(n){return ((n%12)+12)%12;});
  const tem=function(p){return pcs.indexOf(p)>=0;};
  const fora=[];
  if(!tem(2))fora.push(9);
  if(!tem(4)&&!tem(5))fora.push(11);
  if(!tem(8)&&!tem(9)&&!tem(6))fora.push(13);
  return fora;
}
function earSemisDaExt(n){
  const x=EAR_EXTS.find(function(e){return e[0]===n;});
  return x?x[1]:null;
}

// Spelling used only where there is no key to derive one from: the Drone and
// Free note pickers. Flats by preference, with F# the single exception — that
// is the one pitch class where the flat spelling wins nothing (F# major and Gb
// major both carry six accidentals) and players read F#. Scales and arpeggios
// ignore this entirely and spell themselves from their own key.
const DEFAULT_SPELL=[
  {letterIdx:0,acc: 0},
  {letterIdx:1,acc:-1},
  {letterIdx:1,acc: 0},
  {letterIdx:2,acc:-1},
  {letterIdx:2,acc: 0},
  {letterIdx:3,acc: 0},
  {letterIdx:3,acc: 1},
  {letterIdx:4,acc: 0},
  {letterIdx:5,acc:-1},
  {letterIdx:5,acc: 0},
  {letterIdx:6,acc:-1},
  {letterIdx:6,acc: 0},
];
// How a given pitch class reads as the root of whatever is currently selected.
function rootLabelFor(pc){
  const degrees=activeDegrees();
  if(!degrees)return spelledText(DEFAULT_SPELL[pc]);
  const r=spell(pc,degrees,letterWalk());
  return r?noteText(r.letters[0],r.accs[0]):spelledText(DEFAULT_SPELL[pc]);
}

/* Declared up here, and not beside the sampler where they used to sit, because
   the fresh state below picks a note and needs them: a const is not hoisted. */
const FREE_DEFAULT_OCT=3,DRONE_DEFAULT_OCT=3;

let state={
  mode:'drone',
  // what the notes are called on the screen; nothing about the sound
  noteNames:'letters',
  /* pitch class -> octave; a drone may be a chord.

     A C to begin with, and below a C major scale and a C major chord, because
     a mode that opens on its own instrument opens with Start under your thumb
     and Start has to do something. Fresh, all three of these were empty: the
     button was lit, looked normal, and played an empty sequence. That was
     survivable while the first screen was a grid of boxes telling you to go
     and choose; it is not survivable now that you land on the chooser.

     The choice is on the screen you land on, already marked, one tap from
     being something else — the app answers its own question out loud rather
     than silently, which is what 60 BPM has always done for the metronome. */
  droneSelected:{C:DRONE_DEFAULT_OCT},
  root:'C',rootOct:3,
  scaleGroup:'gregorian',scaleName:'Ionian',   // Ionian is the major scale
  chordGroup:'triad',chordName:'Major',
  // span/rootOct are what is playing now; the "Wanted" values are what the user
  // asked for, so a range clamp can be undone once the key allows it again
  span:1,spanWanted:1,rootOctWanted:3,direction:'up',startDeg:0,
  seqPattern:'plain',      // the shape walked from each degree; see SEQ_PATTERNS
  /* A shape of your own, as offsets from the degree the shape starts on: tap 1,
     3, 2, 4 and it holds [0,2,1,3]. A degree may be taken more than once — the
     order you tap is the order it plays, which is the same bargain the study
     list makes, and a shape that returns to a note is a real exercise. */
  seqCustom:[],
  /* Whether an arpeggio takes the octave on top. C E G Bb is the chord; C E G
     Bb C is the chord and the note it is built on, played again. Both are how
     people practise, so it is asked rather than decided. */
  arpTop:true,
  /* Up and back turns on one note, and that note sounds once: C D E F G A B C
     B A G... Sounding it twice puts a beat on the turn — which is how the turn
     itself is practised, and how a lot of teachers write it out. Off, because
     the line as written is what a scale is. */
  repeatTurn:false,
  /* What Up-Down means once something is rotating. Off: the rotation takes
     turns — ionian up, dorian down, which is the older rule and what the modes
     tour is built on. On: each item goes up and back down before the rotation
     moves at all. */
  bothWays:false,
  blueNotes:false,           // the added note in the two pentatonics

  /* Ear training. Which intervals are in play, how they are sounded, and
     whether they always set off from the note the app is on or from anywhere.
     The seven it opens with are the ones a first lesson uses. */
  /* Ear training. `kind` is which question is being asked — nothing until one
     is chosen, which is what puts the list of kinds on the screen. Each kind
     keeps what is in play for it, so moving between them loses nothing. */
  ear:{kind:null,roam:false,
       sel:{1:true,2:true,3:true,4:true,5:true,7:true,12:true},how:'up',
       /* How many octaves of room the two notes have: one, and the interval is
          the shape the ear knows; two or three, and the same interval has to be
          recognised with an octave inside it. */
       span:1,
       /* How many bars of rhythm are dictated at a time. Two is a phrase you
          can hold; four is a memory as much as an ear. */
       bars:2,
       scales:{'Ionian':true,'Dorian':true,'Mixolydian':true,'Aeolian':true},
       chords:{'Major':true,'Minor':true,'Augmented':true,'Diminished':true},
       chordHow:'up',
       /* Whether a chord may arrive with an extension on it. Switched on, it is
          a coin toss each time: not knowing whether there is one is the whole
          difficulty. */
       chordExt:false,
       figs:{'4':true,'8':true,'3':true,'16':true,'r':true},bpm:84,
       /* A scale can be asked going up, coming down, or both — and at the speed
          that makes it hard. Which of them is what most of the difference
          between an easy exercise and a hard one is made of. */
       scaleDir:'updown',scaleVel:0.34,
       /* Simple or compound: whether the beat divides in two or in three. */
       composto:false,
       /* Which of the three sets of settings was last asked for. It is a
          shortcut, not a mode: everything it sets stays where it can be
          changed by hand afterwards. */
       nivel:'medio'},
  keyTimbre:'piano-real',
  /* How much keyboard is on the screen when the phone is held sideways. */
  keyOctaves:2,
  freeSelected:{C:FREE_DEFAULT_OCT},freeRoot:'C',freeSpan:1,freeSpanWanted:1,freeDirection:'up',
  /* Whether a free set of notes takes its first note again an octave up before
     it turns back. C E G with it is C E G C; without it the line is the three
     notes and nothing else. A scale always takes its octave — that is what an
     octave of a scale is — but a handful of notes you chose is not a scale, and
     three notes that end on a fourth C were never asked for. */
  freeTop:true,
  // remembered separately per mode family: Drone can only use a sustaining
  // wave, the sequence modes default to the sampled piano
  timbre:'strings',droneTimbre:'strings',seqTimbre:'piano-real',volume:0.7,
  // per-beat click: 'low' (accent) | 'high' | 'off'; filled in by buildBeats
  bpm:60,sig:4,clickVol:0.7,noteLen:'sub',accents:[],accentsTouched:false,subdiv:1,
  /* Which click. 'wood' is the one the app has always had — a decaying sine,
     which sits under an instrument rather than on top of it. 'digital' is the
     same pitches with their odd harmonics and a shorter decay: harder, and
     audible next to a loud instrument, which a sine at the same level is not. */
  clickSound:'wood',
  /* The base is that every round starts on beat one. Letting the phrase drift
     against the pulse is a real exercise and it is offered right there, but it
     is the thing you ask for — opening the app already drifting means a phrase
     that does not divide the bar quietly stops landing where you expect, and
     that has to be a choice rather than a surprise. */
  /* The click marks the beat and the notes carry the figure. Following the
     figure is still there, one tap away; it is no longer what you start with. */
  alignPasses:true,clickFollowsFigure:false,
  // Polyrhythm: two independent layers over one shared cycle. The tempo sets
  // layer A's pulse, so at 120 with A=4 the cycle is two seconds and B fits its
  // own count into exactly that.
  poly:{on:false,a:4,b:5,notesFollow:'a',accA:[],accB:[],touched:false},
  /* A level for each layer. There was one number, fixed at 0.9, with nothing to
     change it: the second layer was always a hair under the first and that was
     that. Hearing a polyrhythm is largely a matter of which side you lean on,
     so each side has its own fader. */
  polyVolA:1,polyVolB:0.9,
  countBars:0,
  // 'off' | 'key' — only when the key moves | 'change' — any new key or mode
  countWhen:'off',
  // The metronome plays a style instead of a click: 'click' is the click.
  groove:'click',sigBeforeGroove:null,
  kit:'recorded',            // 'recorded' or 'machine'
  density:'normal',          // how full a style plays: 'light', 'normal', 'busy'
  balladHat:false,           // the foot on two and four, under the brushes
  /* One level per drum, over whatever the pattern asks for. Nothing else can
     answer "the hi-hat is too quiet against the brushes": the patterns are
     written to balance each other, and what balances on headphones does not on
     a phone. */
  mix:{k:1,s:1,h:1,o:1,d:1,r:1,w:1,x:1},
  /* A pattern of the player's own. Kept in the same twelfths the styles use, so
     what is written is exactly what plays; the editor is a view onto it at a
     resolution a finger can hit. */
  /* Two patterns, not one written twice, and each one whole: its own notes and
     its own length. Simple can run four bars and compound two. Choosing one
     chooses it for writing and for playing at once — there is no third state
     where you are looking at one and hearing the other.

     They never cross: four sixteenths do not fit in three triplets, so anything
     that converted between them would be dropping a note and calling it a
     conversion. */
  /* pen is the level a tap writes with, and it opens on the loudest of the
     three. It used to open on the middling one, and that is measurable: the
     same rock beat written by hand rendered at peak 0.245 against the written
     style's 0.439 — half the level, and reported as the pattern being quiet on
     a tablet. Written at the top level it renders at 0.446, which is the style
     to within a hair. Ghost notes are still a tap on the Level buttons away;
     what changes is which one you get without asking. */
  /* pen starts at 2, the middle. Carl, 29-12-2026: "deve começar sempre na
     dinâmica média." It was 3, the hardest, so everything anybody wrote went
     in at full force and had to be taken down afterwards. "Sempre" is already
     true without anything else being done: the pen is a tool and not part of
     the pattern, patLoadInto never carries it, so nothing restores it and
     every session opens on this number. */
  custom:{grid:16,b16:1,b12:1,h16:[],h12:[],pen:2},
  // In Drone the metronome is not the point, so there it is asked for
  metroInDrone:false,
  // Practice progressions: what changes each time the sequence comes round.
  /* One study list, holding scales and chords together: a rotation of "the
     dorian, then a minor seventh on the same root" is a real exercise and there
     was no way to ask for it. Each item says which it is, and what is playing
     follows the item rather than the panel you happen to be looking at. */
  practice:{rootMove:'stay',repeat:'loop',modesTour:'back',useList:false,list:[],
    /* One rotation across Scale and Arpeggio, which is what a rotation made of
       scales AND chords needs. Not part of any mode's bundle: it says how the
       two modes relate, so it cannot belong to either of them. */
    listLinked:true,
            useSubdivList:false,subdivList:[],subdivDir:'up',
            /* When the notes are set to change layer under a polyrhythm, this
               is how many bars they stay on each of them — a bar being one turn
               of the base layer, whatever it has been set to. */
            followBars:1,
            /* The tempo can change on its own two ways: in steps, so many BPM at
               a time, or as a ramp that slides from where you are to where you
               want to be over so many minutes. 'every' is either a pass — one
               round of whatever is playing — or a number of minutes. */
            gapMode:'off',gapMinutes:10,gapKeepOne:true,
            tempoMode:'off',tempoStep:5,tempoEvery:'pass',
            rampTo:120,rampMinutes:10,rampFrom:null,
            passCount:4,passUnit:'bar'},
  playing:false,tunerA4:440,tunerTemp:'equal',tunerKey:0,
  listKind:null,             // which kind the rotation is on right now
};
/* Three ways the key can move between passes. "Through the modes" is the one
   that does not move the key at all: it moves the tonic up to the next degree
   and takes the next mode with it, so C ionian hands over to D dorian and the
   seven of them are one exercise in one key. It needs a family whose members
   are the rotations of one scale, which is what the seven-note families are and
   what a pentatonic, a chord or a symmetric scale is not. */
const ROOT_MOVES=[{k:'stay',label:'Stay'},{k:'fourths',label:'Cycle of 4ths'},
                  {k:'modes',label:'Through the modes'}];
/* Whether the exercise comes round again or stops when it has been through
   everything once. Everything the app can put in rotation nests: the figures
   inside the modes, the modes inside the keys — a round is one traversal of
   the whole of it, however deep it happens to be. */
const REPEATS=[{k:'loop',label:'Loop'},{k:'once',label:'Once'}];
const MODE_FAMILIES=['gregorian','melodic','harmonic','harmonicMajor'];
function patternOn(){return !!state.seqPattern&&state.seqPattern!=='plain';}
/* A shape already walks every degree of the scale, so running the modes over
   one gives the same seven chords seven times, rotated: 1 3 5 7 in C ionian
   plays all the diatonic sevenths, and D dorian plays the same set beginning
   one along. Measured — the pitch classes are identical in all seven passes.
   What is left is a change of register and of which chord you start on, and
   Start On says the second of those without promising the modes. */
function modesRunPossible(){
  return state.mode==='scale'&&MODE_FAMILIES.indexOf(state.scaleGroup)>=0
         &&!useListOn()&&!patternOn();
}
function modesRunOn(){return state.practice.rootMove==='modes'&&modesRunPossible();}
/* Which key the run is in, whichever of its modes is playing: the first mode in
   the family is the parent, so the parent's tonic is this many degrees back. */
function modesKeyName(){
  const fam=SCALES[state.scaleGroup];
  if(!fam)return bareName(NOTES.indexOf(state.root));
  const names=Object.keys(fam);
  const at=names.indexOf(state.scaleName);
  const parent=fam[names[0]];
  if(at<0||!parent||at>=parent.length)return bareName(NOTES.indexOf(state.root));
  const pc=((NOTES.indexOf(state.root)-parent[at])%12+12)%12;
  return DEFAULT_SPELL[pc]?spelledText(DEFAULT_SPELL[pc]):NOTES[pc];
}
const TEMPO_STEP_MAX=60;   // beyond this a "gradual" ramp stops being gradual
// Clicks per beat. The beat itself never moves — only how finely it is divided.
/* A figure is normally an even division of the beat, and its key is simply how
   many ticks it has. Swung eighths are the exception: still two ticks, but the
   first holds two thirds of the beat and the second the last third — the
   triplet feel a written pair of eighths is actually played with. So a figure
   is described by how many ticks it has and what share of the beat each takes. */
const SUBDIVS=[
  {k:1,   label:'♩ Quarter'},
  {k:2,   label:'♫ Eighths'},
  {k:'2s',label:'♫ Swing'},
  {k:3,   label:'³ Triplet'},
  {k:4,   label:'♬ 16ths'},        // one word with no space to break at, and a
                                  // phone gives the cell 58px; the abbreviation is
                                  // what a player would write on the part anyway
];
const SWING_SHARES=[2/3,1/3];
function subTicks(k){return k==='2s'?2:k;}
function tickShare(k,i){return k==='2s'?SWING_SHARES[i]:1/k;}
const BPM_MIN=10,BPM_MAX=300;   // 10 is slow enough to place a bow, 300 fast enough for a roll
let studyIdx=0,subdivIdx=0;
let grooveBeat=0;         // where in the accompaniment's bar the pulse is
let rampT0=0,nextStepAt=0; // when the ramp started, and when the next step is due
let resolveNote=null,resolveIn=0;   // the tonic a handover lands on, and when
let pendingCount=false,pendingLanding=null;   // a count asked for by a handover
let metroWasOpen=false;   // how the metronome panel stood before Metro pinned it
/* The metronome opens on the tempo and the bar alone. The groups under them are
   not hidden — they are moved, into a fold — so nothing about them changes and
   nothing is out of reach; it is one tap further down, and the panel is short
   enough to read at a glance. */
/* The order the More panel is filled in. The mixer comes last, after the
   pattern: it balances whatever is playing, so it is the thing you reach for
   once the pattern is written rather than before. */
const METRO_MORE=['count-block','gap-block','speed-block','subdiv-block','pass-block',
                  'groove-block','pattern-block','mixer-block'];
/* The split runs in every mode, not only Metro: the metronome opens on the
   tempo and the bar, and everything else it can do waits behind one more tap.
   What differs is where More sits. In Metro the metronome is pinned open and
   cannot fold, so More is a panel in its own right beneath it. Everywhere else
   the metronome folds, and a panel called "More" standing alone under a closed
   Metronome would be more of nothing — so there it is nested inside, the last
   thing in the metronome's own body, and folds away with it. */
/* Everything the metronome can do lives in the metronome, and each of them is
   a page reached from a box. "More" was a fold that held nine of them and it is
   gone: a drawer inside a panel is what this whole redesign is against. */
function splitMetro(active){
  const more=document.getElementById('metro-more');
  const sec=document.getElementById('metro-section');
  const main=sec&&sec.querySelector('.metro-body');
  if(!more||!main||!sec)return;
  METRO_MORE.concat(['poly-block']).forEach(id=>{
    const el=document.getElementById(id);
    if(el&&el.parentNode!==main)main.appendChild(el);
  });
  /* And the way out goes last, every time. What a page shows is a list of
     blocks, but the order they are shown in is the order they sit in here —
     and poly-block is moved to the end by the loop above, so with the
     polyrhythm on, Options was drawn above the controls it comes after. */
  const opts=document.getElementById('metro-opts-line');
  if(opts&&opts.parentNode===main)main.appendChild(opts);
  more.style.display='none';
  more.open=false;
  spreadPanelsSoon();
}
/* ---------- the metronome that goes away ----------
   It keeps counting and stops sounding, and you keep going. What is being
   trained is not the silence — it is the instant it comes back: if you drifted,
   you hear it there.

   In beats and anywhere, not in whole bars. Handing back beat one at the end of
   every gap is a crutch when what you are doing is improvising; whether you
   want that crutch is a switch of its own, because it is the difference between
   holding a groove, where you must be sure of the one, and playing over the bar
   line, where being sure of it is the thing you are trying to stop needing.

   The level is where it ends up and the minutes are how long it takes to get
   there — the same shape the tempo ramp already has. Start and the metronome is
   whole; it thins out from under you as the time runs. */
const GAP_LEVELS={
  light: {silencio:[1,2], toca:[6,10]},
  normal:{silencio:[2,4], toca:[3,6]},
  heavy: {silencio:[4,8], toca:[1,3]},
};
let gapT0=0,gapCala=0,gapToca=0;
function gapOn(){return state.practice.gapMode!=='off'&&!!GAP_LEVELS[state.practice.gapMode];}
function gapArm(t0){gapT0=t0;gapCala=0;gapToca=0;}
/* Nought when it begins and one when the time is up. With no minutes asked for
   it is one from the first beat: the level, straight away. */
function gapDificuldade(when){
  const m=state.practice.gapMinutes|0;
  if(!m)return 1;
  return Math.max(0,Math.min(1,(when-gapT0)/(m*60)));
}
function gapSorteia(d){
  const L=GAP_LEVELS[state.practice.gapMode];
  const entre=(a,b)=>a+(b-a)*d;
  const inteiro=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
  /* The silence grows towards the level and the stretch that sounds shrinks
     towards it. At the start the stretch is long enough that nothing goes
     missing for a good while, which is what makes the curve a curve. */
  const sMax=Math.max(1,Math.round(entre(1,L.silencio[1],d)));
  const sMin=Math.max(1,Math.min(sMax,Math.round(entre(1,L.silencio[0],d))));
  const tMin=Math.max(1,Math.round(entre(24,L.toca[0],d)));
  const tMax=Math.max(tMin,Math.round(entre(32,L.toca[1],d)));
  gapCala=inteiro(sMin,sMax);
  gapToca=inteiro(tMin,tMax);
}
/* Called once for each beat, in order. Answers whether this one is heard. */
function gapBeat(when,beatIdx){
  if(!gapOn())return true;
  const d=gapDificuldade(when);
  if(d<0.02){gapCala=0;gapToca=0;return true;}
  if(gapCala<=0&&gapToca<=0)gapSorteia(d);
  if(gapToca>0){gapToca--;return true;}
  gapCala--;
  // the one survives if you asked it to, and the gap is no shorter for it
  return state.practice.gapKeepOne&&beatIdx===0;
}
// how far into the current pass the metronome is, when nothing else marks one
let metroBars=0,metroBeats=0,metroCycles=0;
/* Ticks of click still owed before the notes come in. The clicks run throughout;
   only the notes wait, which is what a count-in is. */
let countTicks=0;
/* A count-in has to end on a downbeat, or it is not a count-in.

   This used to add whole bars from wherever the pass happened to end, and since
   the phrases drift against the pulse on purpose, that was almost never a bar
   line: end a phrase on the first beat of a bar and you were given that beat and
   four more, entering off the bar. So the count now takes what is left of the
   bar first and adds the rest as whole bars — end on beat one of four and you
   wait the three that remain, and come in on the next first beat. A sliver is
   not a count, so anything under a beat is given a bar of its own instead. */
/* The nearest tonic to a note: what the phrase is reaching for when it lands. */
/* Which note a phrase comes home to, in the mode it is being played in.

   The scale and the arpeggio have a root and it is theirs. Free has whatever
   you marked as the start of the line you built — and if you marked none, the
   lowest note of it, which is where the line sets off from anyway.

   It used to ask state.root whatever the mode was, and in Free that is the
   scale mode's root, left standing wherever it was last used. So a line built
   on C, counted in each round, came home to whatever D or G the other mode
   happened to be holding; and where that was the note the line had just
   finished on, you heard the same note twice and then the count. */
function pcDaTonica(){
  if(state.mode!=='free')return NOTES.indexOf(state.root);
  if(state.freeRoot&&(state.freeRoot in state.freeSelected))
    return NOTES.indexOf(state.freeRoot);
  const list=Object.keys(state.freeSelected)
    .map(pc=>semitone(pc,state.freeSelected[pc])).sort((a,b)=>a-b);
  return list.length?((list[0]%12)+12)%12:-1;
}
function tonicNear(abs){
  const pc=pcDaTonica();
  if(pc<0)return abs;
  let best=null;
  for(let k=-12;k<=12;k++){
    const cand=abs+k;
    if(((cand%12)+12)%12!==pc)continue;
    if(best===null||Math.abs(cand-abs)<Math.abs(best-abs))best=cand;
  }
  return best===null?abs:best;
}
/* A phrase should finish where a phrase finishes: on the tonic, on a downbeat.
   So when a pass hands over, the line runs to the next bar line, lands there on
   the tonic of the key it has just been in, and only then does the count-in run
   — the rest of that bar, and any further bars asked for. Starting from silence
   there is nothing to land, so that count is the bars asked for and no more. */
function beginCount(landOn){
  resolveNote=null;resolveIn=0;
  /* Not pulseOnly() any more. A count-in was ruled out wherever no notes play,
     which ruled it out of the metronome itself — where four bars of click
     before the exercise starts is exactly what it is for. What is still ruled
     out is the drone: it has no bar to count and nothing to come in on. */
  if(!(state.countBars>0)||state.mode==='drone'){countTicks=0;return;}
  /* Under a polyrhythm there are no subdivision ticks to count in: that clock
     does not run, the cycle is the only unit there is, and the cycle is the
     bar — the base layer's own count. So the count is that many cycles, and
     the poly scheduler pays one off per turn. Nothing lands on the first note
     there either: the layers begin together at the top of a cycle, which is
     the downbeat a count-in exists to deliver you to. */
  if(state.poly.on){countTicks=state.countBars;return;}
  const t=subTicks(activeSubdiv||currentSubdiv());
  const bar=Math.max(1,state.sig*t);
  const into=(beatIdx*t+subIdx)%bar;
  let toBar=bar-into;                       // whatever is left of this bar
  if(toBar<t)toBar+=bar;                    // too little to count: take another
  if(landOn!=null){
    /* The landing is on the next bar line — and if the phrase has just arrived
       on one, that is this very tick rather than a bar away. countTick() emits
       the note when this counter reaches zero, so it is one more than the ticks
       to wait. */
    resolveNote=landOn;
    resolveIn=(into===0?0:(bar-into))+1;
    countTicks=(resolveIn-1)+state.countBars*bar;
  } else {
    countTicks=toBar+(state.countBars-1)*bar;
  }
}
// One tick of a count-in. Returns the note that falls on it, which is the
// landing tonic or nothing at all.
function countTick(){
  if(countTicks<=0)return null;
  countTicks--;
  let out=null;
  if(resolveIn>0){
    resolveIn--;
    if(resolveIn===0)out=resolveNote;
  }
  if(countTicks===0){tickCount=0;grooveBeat=0;}
  return out;
}
// How long one note of the sequence lasts, expressed against the metronome.
// 'sub' is the point of the table-of-time exercise: the notes take the figure,
// so eighths give two notes per beat and sixteenths four.
const NOTE_LENS=[{k:'sub',label:'Per figure'},{k:'beat',label:'Per beat'},{k:'bar',label:'Per bar'}];

let sequence=[];
let audioCtx=null,masterGain=null,masterLimit=null;
/* How much of full scale the app is allowed to use, before the limiter. */
const SAIDA=0.85;
function nivelDeSaida(){return state.volume*SAIDA;}
/* The click, the kit and the poly pulses carry their own levels and are not
   meant to follow the Timbre fader — but they were going straight out, past
   the ceiling as well as past the fader. They join the limiter instead: their
   own level, the same roof. */
function saidaDoClique(){return masterLimit||audioCtx.destination;}
/* Whether a finger has landed on the page yet. An AudioContext built before the
   first one is a context WebKit 15 never grants playback to: it resumes, it
   reports "running", its clock advances, everything scheduled on it is
   scheduled — and not a sound comes out. Nothing may build one before this is
   true. The list of events is deliberately generous: a device that fired none
   of them would have an app that never makes a sound. */
let houveGesto=false;
['pointerdown','mousedown','touchstart','touchend','keydown','click'].forEach(ev=>
  document.addEventListener(ev,()=>{houveGesto=true;},{passive:true,capture:true}));

/* ---------- the trace ----------
   An iPad is not something I can hold, and I have now been wrong twice about
   this keyboard from here: the stutter was not the reconciliation, and the
   notes that stop were not samples cut off while still sounding — measured,
   every one of them fades to between -45 and -60 dB before it ends. Rather
   than guess a third time, the device says what it did.

   Off unless the address carries ?diag, and off is genuinely off: one regex
   on first call, then nothing. It draws over the app rather than inside it,
   so no layout of the app's can move because of it, and it is deliberately
   inside the real app instead of a page built to imitate it — what it records
   is what actually happens, which a copy could not promise. */
let diagLinhas=null,diagEl=null,diagT0=0;
function diag(txt){
  if(diagLinhas===false)return;
  if(diagLinhas===null){
    if(!/[?&]diag\b/.test(location.search)){diagLinhas=false;return;}
    diagLinhas=[];diagT0=performance.now();
    diagEl=document.createElement('pre');
    diagEl.id='diag-trace';
    diagEl.setAttribute('style','position:fixed;left:0;right:0;top:0;z-index:99999;'+
      'margin:0;padding:4px 6px;max-height:42vh;overflow:hidden;'+
      'background:rgba(0,0,0,.86);color:#9f9;font:10px/1.25 ui-monospace,monospace;'+
      'white-space:pre-wrap;pointer-events:none');
    (document.body||document.documentElement).appendChild(diagEl);
  }
  diagLinhas.push(((performance.now()-diagT0)/1000).toFixed(2)+'  '+txt);
  if(diagLinhas.length>22)diagLinhas.shift();
  diagEl.textContent=diagLinhas.join('\n');
}
let liveNodes=[];          // continuously-sounding drone nodes
let schedNodes=[];         // nodes scheduled for upcoming beats
let schedPiano=[];
let pendingTimeouts=[];
let metroScheduler=null;
let nextBeatTime=0,beatIdx=0,seqIdx=0,tickCount=0,subIdx=0,activeSubdiv=1;
let roundsInFigure=0,pendingNoteLenChange=false;
const lookahead=0.12,schedInterval=25;

/* The screen, while something is sounding.

   A metronome is the one thing here you set going and then do not touch, and a
   phone counts not being touched as nothing happening: it locks, and on iOS the
   audio goes with the screen. A student of Carl's lost the click in the middle
   of practising and, when she woke the phone, the bar came back in a different
   place from the one she was playing in. So while the app is sounding it asks
   the browser to hold the screen awake, and gives it back the moment it stops.

   The lock is dropped whenever the page is hidden, which is why it is asked for
   again on the way back. Where the browser has no such thing — an older iOS, a
   desktop — the call does nothing and the phone behaves as it always did. */
let ecraSeguro=null;
function seguraEcra(){
  if(ecraSeguro||!navigator.wakeLock||document.hidden)return;
  try{
    navigator.wakeLock.request('screen').then(s=>{
      /* it can arrive after the sound has already stopped */
      if(!state.playing){try{s.release();}catch(e){}return;}
      ecraSeguro=s;
      s.addEventListener('release',()=>{ecraSeguro=null;});
    }).catch(()=>{});
  }catch(e){}
}
function largaEcra(){
  const s=ecraSeguro;ecraSeguro=null;
  if(s){try{s.release();}catch(e){}}
}

/* The clock, on the way back from an interruption.

   There are two ways it can be wrong, and the scheduler already knew one: a
   clock that jumped ahead, which would have it fire a burst of catch-up beats.
   The other is the phone locking, and it is the opposite — the audio clock does
   not run on, it freezes. Nothing sounds, and when the screen comes back the
   scheduler finds a beat due in a moment and carries on in the middle of the
   bar, seconds after the player stopped hearing it.

   Real time is the witness. Where it has run on and the audio clock has not,
   what happened was silence, and the bar starts again from its first beat —
   the same answer the other case gets, and the only one a player can follow. */
let relogioVisto=null;
function houveInterrupcao(){
  const real=performance.now()/1000, som=audioCtx.currentTime;
  const v=relogioVisto;
  relogioVisto={real,som};
  if(!v)return false;
  return (real-v.real)-(som-v.som)>0.4;
}


/* ---------- pitch helpers ---------- */
function semitone(pc,oct){return NOTES.indexOf(pc)+oct*12;}
function pcOf(s){return NOTES[((s%12)+12)%12];}
function octOf(s){return Math.floor(s/12);}

// pitch-class -> {name,letterIdx,acc} for whatever scale/chord is selected
let spellMap=null;

function nameOf(s){
  const pc=((s%12)+12)%12;
  const e=(spellMap&&spellMap[pc])||DEFAULT_SPELL[pc];
  return spelledText(e)+octForSpelled(s,e.letterIdx,e.acc);
}
function bareName(pc){return spelledText((spellMap&&spellMap[pc])||DEFAULT_SPELL[pc]);}

function rebuildSpelling(){
  spellMap=null;
  const degrees=activeDegrees();
  if(!degrees||(state.mode!=='scale'&&state.mode!=='arpeggio'))return;
  const res=spell(NOTES.indexOf(state.root),degrees,letterWalk());
  if(!res)return;
  /* Both rules below belong to the plans, and only to them. A scale with more
     notes than letters cannot use each letter once, so it is spelled to a plan
     — and a plan that reads well from C can force a double flat from Eb: the
     whole-half diminished came out "Eb F Gb Ab Bbb Cb C D", which nobody writes
     to practise from. The same for Cb and Fb, which the chromatic's plan forces
     from a flat root: a rising chromatic from Gb read "...Bb Cb C..." where
     every player reads B.

     A seven-note scale has no plan. It walks one letter per degree, so its
     spelling is right by construction however many accidentals it costs, and
     that is what an edition prints: Ab melodic minor IS "Ab Bb Cb Db Eb F G",
     the altered scale IS "C Db Eb Fb Gb Ab Bb", C ultra locrian IS "C Db Eb Fb
     Gb Ab Bbb". Refusing those sent 43 of them back to a plain spelling that
     used one letter twice and left another out — F locrian read "F F# Ab Bb B
     Db Eb", with two F's and two B's in a seven-note scale. Worse than the
     double flat it was avoiding, and wrong. */
  const planned=playingKind()!=='chord'&&!!letterPlanFor(state.scaleGroup,state.scaleName);
  if(planned&&res.accs.some(a=>Math.abs(a)>1))return;
  if(planned&&res.letters.some((l,i)=>(l===0||l===3)&&res.accs[i]<0))return;
  spellMap={};
  degrees.forEach((d,i)=>{
    spellMap[(NOTES.indexOf(state.root)+d)%12]={letterIdx:res.letters[i],acc:res.accs[i]};
  });
}
function freqOf(s){return 440*Math.pow(2,(s-semitone('A',4))/12);}
function stdName(s){const map={'C#':'Db','D#':'Eb','F#':'Gb','G#':'Ab','A#':'Bb'};const pc=pcOf(s);return(map[pc]||pc)+octOf(s);}
/* The line is not there while it has nothing to say, so saying something makes
   the panels above it move: they are asked to give the room back. */
/* A line that asks for something is true until it is given: it stayed on the
   screen after the scale had been picked, which reads as the app not having
   noticed. Marked here, cleared where the asking stops being true. */
let faltaAlgo=false;
function setStatus(m,pedido){
  const el=document.getElementById('status-bar');
  const had=el.textContent!=='';
  el.textContent=m;
  faltaAlgo=!!(m&&pedido);
  if(had!==(m!==''))spreadPanelsSoon();
}

/* ---------- audio core ---------- */
// Browsers — and iOS WKWebView, which is what Capacitor runs — can hand back a
// suspended AudioContext even when it is constructed inside a user gesture.
// While suspended, currentTime never advances, so the lookahead scheduler sees
// every beat as "not due yet" and deadlocks after the first click. Always
// resume, and wait for it before reading the clock.
/* A phone plays web audio through its "ambient" session unless it is told
   otherwise, and ambient means two things a practice tool cannot live with: the
   ring/silent switch silences it, and another app's alert can take the session
   away and not hand it back. In a lesson the phone is on silent — that is the
   whole point of it being on silent — and a mail arriving must not end the
   metronome. Asking for "playback" says this is the audio the user came for.
   Safari has honoured it since 16.4; where it is missing the call does nothing
   and the old behaviour stands. */
/* Which session the app needs right now. "playback" is output only — asking for
   it is what makes the sound survive the ring/silent switch, and it is also what
   stops the microphone dead: iOS will not open a capture device inside a
   playback session, so the tuner asked for the mic, was refused without ever
   showing a prompt, and reported that it needed permission it could not be
   given. The tuner wants "play-and-record", and nothing else plays while the
   tuner is open anyway. */
let wantMic=false;
function wantedSession(){return wantMic?'play-and-record':'playback';}
function claimAudioSession(){
  try{
    const s=navigator.audioSession;
    const want=wantedSession();
    if(s&&s.type!==want)s.type=want;
  }catch(e){}
}

/* An interruption does not end when it is announced. Asking once, at the moment
   the context is taken away, is asking while the alert is still playing — the
   resume is refused and the app stays silent with nothing more scheduled. So it
   keeps asking, and stops the moment it is running again. */
let resumeTimer=0;
function keepRunning(){
  clearTimeout(resumeTimer);
  if(!audioCtx||!state.playing)return;
  if(audioCtx.state==='running')return;
  claimAudioSession();
  try{audioCtx.resume();}catch(e){}
  resumeTimer=setTimeout(keepRunning,400);
}

/* Sound that comes back from a screen that went to sleep.

   The screen is held awake while something sounds, and not while the app sits
   open doing nothing — so it does go out, and on iOS the audio session goes
   out with it. What comes back is not always the context you left: it says it
   is running, its clock is stopped, and nothing it schedules is heard. The
   phone still lists the page as the thing playing, and going there, pausing it
   and coming back is what put it right by hand. That pause is an interruption
   the page is told about, and it ends with the session being taken again.

   So the page does for itself what that hand did, in three steps, each tried
   only because the one before it did not work:

     - ask for the session and resume the context;
     - give the session back and take it again, with a silent sound pushed
       through the output, which is what makes the hardware open;
     - and if the clock still has not moved, build the whole thing again. A
       context that has been taken away and not handed back cannot be talked
       round, and everything standing on it — the samplers, the drums, the
       sustain loops — is rebuilt as it is asked for, the way it arrived.

   The clock is the witness throughout: a context that is really running moves
   it, and one that only says so does not. */
let acordando=null,voltouDoEscuro=false;
function relogioAnda(ms){
  if(!audioCtx)return Promise.resolve(false);
  const t0=audioCtx.currentTime;
  return new Promise(r=>setTimeout(()=>r(!!audioCtx&&audioCtx.currentTime>t0+0.004),ms));
}
/* One sample of silence. It is not for hearing: an output that has been idle
   opens when something is played through it, and nothing else asks it to. */
function sopraMudo(){
  try{
    const b=audioCtx.createBuffer(1,1,audioCtx.sampleRate);
    const s=audioCtx.createBufferSource();
    s.buffer=b;s.connect(audioCtx.destination);s.start(0);
  }catch(e){}
}
async function reconstroiAudio(){
  const velho=audioCtx;
  const tocava=state.playing;
  if(tocava){state.playing=false;stopPlayback();}
  audioCtx=null;masterGain=null;masterLimit=null;
  Object.keys(samplers).forEach(k=>delete samplers[k]);
  Object.keys(loopBufferCache).forEach(k=>delete loopBufferCache[k]);
  drumBufs=null;drumsLoading=false;drumsFailed=false;
  try{if(velho&&velho.state!=='closed')velho.close();}catch(e){}
  await initAudio();
  const vivo=!!audioCtx&&await relogioAnda(90);
  if(tocava&&vivo){
    /* Same care Start takes: the voice was loaded into the context that has
       just been thrown away, so on a sampled timbre the notes wait for it. */
    const arranca=()=>{state.playing=true;setPlayUI(true);startPlayback();};
    if(state.mode!=='metro'&&isSampled(state.timbre)&&!samplerReady(state.timbre))
      loadSampler(state.timbre,arranca);
    else arranca();
  }
  else if(tocava)setPlayUI(false);
  return vivo;
}
/* podeReconstruir: only where we are inside a press. A new context built
   without one is refused on iOS and comes up mute for the life of the page,
   which would turn a context that might still have been woken into one that
   certainly cannot be. */
function garanteAudioVivo(podeReconstruir){
  if(!audioCtx)return Promise.resolve(true);
  if(acordando)return acordando;
  acordando=(async()=>{
    claimAudioSession();
    if(audioCtx.state!=='running'){try{await audioCtx.resume();}catch(e){}}
    if(await relogioAnda(90))return true;
    try{await audioCtx.suspend();}catch(e){}
    try{const s=navigator.audioSession;if(s)s.type='auto';}catch(e){}
    claimAudioSession();
    try{await audioCtx.resume();}catch(e){}
    sopraMudo();
    if(await relogioAnda(140))return true;
    return podeReconstruir?reconstroiAudio():false;
  })();
  return acordando.finally(()=>{acordando=null;});
}

function initAudio(){
  if(!audioCtx){
    /* The one rule this file has about the context: it is built inside a
       gesture or not at all. Built cold it is silent for the life of the page
       on WebKit 15, and nothing later can repair it. */
    if(!houveGesto)return Promise.resolve();
    claimAudioSession();
    audioCtx=new(window.AudioContext||window.webkitAudioContext)();
    /* iPadOS interrupts an audio session for its own reasons and the page is
       told by this and by nothing else. If a held chord dies at a moment with
       no touch event against it, this is where to look. */
    try{audioCtx.onstatechange=()=>diag('AUDIO passou a '+audioCtx.state);}catch(e){}
    masterGain=audioCtx.createGain();
    masterGain.gain.value=nivelDeSaida();
    /* Everything the app makes goes out through a limiter. The master used to
       sit at 0.4 of full scale with nothing after it — headroom held back by
       hand, because a drone of five notes with a click and a kit over it can
       sum past one and clip. Measured, a single piano note was peaking at 0.24
       and a chord at 0.36: eight or nine decibels below where a music app sits,
       which a phone's own speaker hides and a speaker across the room does not.
       With something to catch the peaks, the ceiling can be where it belongs
       and the quiet material comes up with it. */
    masterLimit=audioCtx.createDynamicsCompressor();
    masterLimit.threshold.value=-3;
    masterLimit.knee.value=0;
    masterLimit.ratio.value=20;
    masterLimit.attack.value=0.003;
    masterLimit.release.value=0.25;
    masterGain.connect(masterLimit);
    masterLimit.connect(audioCtx.destination);
    // iOS suspends the context on a phone call or when backgrounded and never
    // restarts it on its own.
    audioCtx.onstatechange=keepRunning;
    document.addEventListener('visibilitychange',()=>{
      // the screen lock is dropped by the browser whenever the page goes away,
      // so coming back to a running metronome asks for it again
      if(document.hidden){voltouDoEscuro=true;return;}
      keepRunning();
      if(state.playing)seguraEcra();
      /* What can be done without a press is done now, so that a screen woken
         and played straight away is already right. What needs one waits. */
      if(voltouDoEscuro)garanteAudioVivo(false);
    });
    /* A gesture is the one thing iOS never refuses, so any touch while the
       sound is meant to be running is taken as permission to have it back —
       and the first touch after the screen was away is also where a context
       that came back dead is allowed to be built again. */
    const aoTocar=()=>{
      keepRunning();
      if(!voltouDoEscuro)return;
      voltouDoEscuro=false;
      garanteAudioVivo(true);
    };
    ['pointerdown','keydown','touchend'].forEach(ev=>
      document.addEventListener(ev,aoTocar,{passive:true}));
  }
  claimAudioSession();
  if(audioCtx.state==='running')return Promise.resolve();
  let p;
  try{p=audioCtx.resume();}catch(e){}
  // Older WebKit returns undefined instead of a Promise.
  return(p&&typeof p.then==='function')?p.catch(()=>{}):Promise.resolve();
}

/* ---------- sampled instruments ----------
   Carl's own instruments, played and recorded by him: seventeen notes each,
   from C2 up every three semitones to C6, built by tools/build-samples.py.

   Seventeen and not eighty-eight. A borrowed soundfont ships every note because
   it cannot know what will be asked for; here the sampler can shift a sample in
   cents at playback, and three semitones apart means nothing is ever more than
   one semitone from a real recording. The file carries a fifth of the bytes and
   every note in it was actually played.

   Nothing is retuned in the file. `tune` is each note's measured error in
   cents, which the app subtracts from the shift it is already making — one
   resampling instead of two.

   The piano's numbers run from -14 at the bottom to +3 at the top, and that
   monotone curve is a piano tuner's stretch, not noise: flat in the bass, sharp
   in the treble, because a piano string is stiff and its partials are not quite
   harmonics, so a piano tuned to the arithmetic sounds wrong to a pianist. It
   is right on a piano and wrong in an app you tune against, so it comes out.

   Measuring it took three tries. Autocorrelation reads a stretched tone sharp —
   17.7 cents on a test tone with a piano's stiffness — and reading the
   fundamental alone fails too, because on this piano's low C the fundamental
   sits 16 dB under the second partial. What the numbers come from is fitting
   the whole series, f(n) = n*f0*sqrt(1+B*n^2), to every partial that can be
   heard, weighted by level: exact to a hundredth of a cent on test tones with
   a weak fundamental and a piano's stretch.

   The strings and the Hammond are looped: they hold as long as the bow and the
   key do, which is what a drone needs. The piano and the Rhodes decay, so they
   are not offered as drones and their samples end where the note does.

   The Hammond's corrections repeat every four entries — -1.2, -0.4, -0.3, -0.6
   and then again an octave up. That is its gearing: a tonewheel organ makes
   every pitch from the same set of gear ratios, so the same small errors come
   back in every octave. Nothing else in this file has a pattern like it, and
   its being there is the measurement checking itself.

   The gains put the four within a decibel and a half of each other, measured as
   loudness over the first second rather than as peaks: a
   struck piano note and a held bow reach the same peak and are nowhere near
   the same loudness.                                                          */
const SAMPLED={
  'strings':   {sf:'strings',file:'vendor/strings-aac.js',
                gain:3,label:'strings',loopForDrone:true,
                tune:{36:-5.4,39:-0.2,42:0.8,45:4.3,48:2.3,51:0.3,54:0.6,57:1.8,60:0.2,
                      63:-4,66:-0.7,69:-2.6,72:1.9,75:0.5,78:2.4,81:1,84:-0.6}},
  'piano-real':{sf:'piano_real',file:'vendor/piano-real-aac.js',
                gain:1.6,label:'piano',loopForDrone:false,
                tune:{36:-14.4,39:-13.1,42:-12.7,45:-7.2,48:-6.3,51:-5.1,54:-4.5,57:-3.9,60:-6.8,
                      63:-2.7,66:-7.7,69:-4.4,72:-3.6,75:-0.3,78:-1.2,81:1.5,84:2.9}},
  'hammond':   {sf:'hammond',file:'vendor/hammond-aac.js',
                gain:1.6,label:'hammond',loopForDrone:true,
                tune:{36:-1.2,39:-0.4,42:-0.3,45:-0.6,48:-1.1,51:-0.3,54:-0.2,57:-0.6,60:-1,
                      63:-0.3,66:-0.2,69:-0.5,72:-1.1,75:-0.3,78:-0.2,81:-0.5,84:-1}},
  'rhodes':    {sf:'rhodes',file:'vendor/rhodes-aac.js',
                gain:0.9,label:'rhodes',loopForDrone:false,
                tune:{36:1.2,39:0.6,42:0.3,45:0.8,48:1.2,51:0.7,54:0.8,57:1.2,60:0,
                      63:1.5,66:0.9,69:1.8,72:0.8,75:2,78:0.1,81:1.9,84:2.5}},
};
/* Which recording to play for a note, and how far to bend it. The samples run
   from C2 to C6; past either end the nearest one is stretched further, which is
   the honest cost of not having played those notes. */
function sampleFor(kind,midi){
  const spec=SAMPLED[kind];if(!spec)return null;
  let melhor=null,dist=1e9;
  for(const k in spec.tune){
    const m=+k,d=Math.abs(m-midi);
    if(d<dist){dist=d;melhor=m;}
  }
  if(melhor===null)return null;
  /* Two different shifts, because two paths need different things. `cents` is
     for playing the recording as it is: the interval, less the error the
     recording was measured to have. `step` is the bare interval, for the drone,
     which corrects itself against the loop it actually built rather than
     against this table — see loopCentsCache. */
  return {midi:melhor,name:midiName(melhor),
          step:(midi-melhor)*100,
          cents:(midi-melhor)*100-spec.tune[melhor]};
}
function midiName(m){
  const N=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
  return N[((m%12)+12)%12]+(Math.floor(m/12)-1);
}
const samplers={};   // timbre key -> {inst,ready,loading,queue}

function samplerFor(k){
  if(!samplers[k])samplers[k]={inst:null,ready:false,loading:false,queue:[]};
  return samplers[k];
}
function isSampled(k){return !!SAMPLED[k];}
function samplerReady(k){return isSampled(k)&&samplerFor(k).ready;}
function soundfontAvailable(){return typeof Soundfont!=='undefined';}

function loadSampler(k,cb){
  const spec=SAMPLED[k];if(!spec)return;
  const S=samplerFor(k);
  if(S.ready){cb&&cb();return;}
  // Queue rather than drop: these are default voices, so pressing Start during
  // the load is the common case, not an edge one.
  if(S.loading){if(cb)S.queue.push(cb);return;}
  if(!soundfontAvailable()){
    setStatus(tr('samples.none','Samples are unavailable — the other timbres still work.'));
    return;
  }
  S.loading=true;
  if(cb)S.queue.push(cb);
  setStatus(tr('samples.loading','Loading {name} samples...',{name:timbreLabel(k)}));
  initAudio();
  const fail=()=>{
    S.loading=false;S.queue=[];
    setStatus(tr('samples.failed','Could not load the {name} — the other timbres still work.',{name:timbreLabel(k)}));
  };
  try{
    Soundfont.instrument(audioCtx,spec.sf,{
      soundfont:'FluidR3_GM',
      destination:masterGain,          // so one volume control governs everything
      nameToUrl:()=>spec.file
    }).then(inst=>{
      S.inst=inst;S.ready=true;S.loading=false;
      setStatus(tr('samples.ready','{name} loaded ✓',{name:timbreLabel(k)}));
      setTimeout(()=>setStatus(''),2000);
      const queued=S.queue;S.queue=[];
      queued.forEach(f=>{try{f();}catch(e){}});
    }).catch(fail);
  }catch(e){fail();}
}

/* ---------- seamless sustain loops ----------
   A drone has to hold for as long as you want to play against it, and no
   recording holds. The strings run six and a half seconds and then stop, and
   looping a take whole puts its attack and its ending in the middle of a held
   note, once a bar, forever.

   A held note is also never quite still. The strings were played straight and
   measure four cents from side to side, which is ten times better than the
   soundfont they replace but not nothing, and a reference that moves is a
   reference you cannot beat against — you cannot hear yourself against
   something that is already beating.

   So the loop is built from a flattened copy of the sustain: track the sample's
   own pitch, then read it back at a rate that cancels the swing and lands on
   the note exactly. The bow noise and the timbre survive; only the wobble goes.
   Then take the steady later part, find the end point whose waveform best
   matches the start, and crossfade the tail into the material just before it,
   so the join is continuous by construction. */
const loopBufferCache={};
/* How far the finished loop sits off its own note, in cents. Measured rather
   than assumed: flattenPitch pulls the loop onto the note when it runs, but it
   declines when it cannot track the pitch well enough — on the Hammond, whose
   tone is so nearly a set of pure sines that the tracker will not vouch for it —
   and then the loop keeps whatever the recording had. Measuring the loop that
   actually came out covers both cases and needs to know which one happened. */
const loopCentsCache={};

/* The pitch contour of the sustain, one reading every 20 ms. The lag search is
   held within 6% of the nominal frequency, which is far wider than any vibrato
   and far too narrow for the octave errors autocorrelation is prone to. */
function pitchContour(d,sr,s0,s1,fNom){
  const per=sr/fNom;
  const win=Math.max(256,Math.round(per*3));
  const hop=Math.max(64,Math.round(sr*0.02));
  const pmin=Math.max(2,Math.floor(per*0.94)),pmax=Math.ceil(per*1.06);
  const pts=[];
  for(let s=s0;s+win+pmax<s1;s+=hop){
    const c=[];let best=-2,bp=pmin;
    for(let p=pmin;p<=pmax;p++){
      let num=0,na=0,nb=0;
      for(let i=0;i<win;i++){const a=d[s+i],b=d[s+i+p];num+=a*b;na+=a*a;nb+=b*b;}
      const v=num/Math.sqrt(na*nb+1e-12);c.push(v);
      if(v>best){best=v;bp=p;}
    }
    // the true peak sits between lags; a parabola through its neighbours finds it
    const i=bp-pmin,y0=c[i-1],y1=c[i],y2=c[i+1];
    let adj=0;
    if(y0!==undefined&&y2!==undefined){const den=y0-2*y1+y2;if(den)adj=0.5*(y0-y2)/den;}
    pts.push({at:s+win/2,f:sr/(bp+adj),q:best});
  }
  return pts;
}

/* How far a contour swings either side of centre, in cents. The outer 5% is
   dropped so one bad reading does not stand for the whole. */
function contourSwing(pts,fNom){
  const c=pts.filter(p=>p.q>0.8).map(p=>1200*Math.log2(p.f/fNom)).sort((a,b)=>a-b);
  if(c.length<6)return null;
  const q=f=>c[Math.min(c.length-1,Math.floor(c.length*f))];
  return (q(0.95)-q(0.05))/2;
}

// The centre of a contour: robust to a few bad readings in a way a mean is not.
function contourCentre(pts){
  const c=pts.filter(p=>p.q>0.8).map(p=>p.f).sort((a,b)=>a-b);
  return c.length?c[c.length>>1]:null;
}

/* Read the sustain back at fNom/f(t): where the player was sharp we read slower,
   where flat, faster. Returns null when the sample is too breathy to track,
   which leaves the caller on the un-flattened path rather than mangling it. */
function flattenPitch(d,sr,s0,s1,fNom){
  const pts=pitchContour(d,sr,s0,s1,fNom);
  if(pts.length<4)return null;
  const qs=pts.map(p=>p.q).sort((a,b)=>a-b);
  if(qs[qs.length>>1]<0.7)return null;
  const fAt=pos=>{
    if(pos<=pts[0].at)return pts[0].f;
    if(pos>=pts[pts.length-1].at)return pts[pts.length-1].f;
    let i=1;while(i<pts.length-1&&pts[i].at<pos)i++;
    const a=pts[i-1],b=pts[i],t=(pos-a.at)/(b.at-a.at);
    return a.f+(b.f-a.f)*t;
  };
  // read the sustain back at a rate given per sample, or at one fixed rate
  const resample=rateAt=>{
    const out=new Float32Array(Math.ceil((s1-s0)*1.2)+4);
    let n=0,pos=s0;
    while(pos<s1-2&&n<out.length){
      const i=Math.floor(pos),fr=pos-i;
      out[n++]=d[i]*(1-fr)+d[i+1]*fr;
      pos+=rateAt(pos);   // sharp here means read slower, which pulls it down
    }
    return out.subarray(0,n);
  };

  /* Two separate faults, and they need separating. One is the wobble; the other
     is that the sample sits off the note to begin with, which in a tuning app is
     the worse of the two.

     Near the extremes of a sample set there is often no clean period to track —
     the top notes are stretched and breathy — and point-by-point flattening
     chases noise there, measuring worse than leaving it alone. But the median of
     the contour is still a sound estimate of where the note sits, so the tuning
     can be corrected with one fixed rate even where the wobble cannot. Take the
     flattened copy only when it measurably steadies the pitch; either way, come
     back in tune. */
  const centre=contourCentre(pts);
  if(!centre)return null;
  const centred=resample(()=>fNom/centre);   // sits sharp, so read it slower
  const flat=resample(pos=>fNom/fAt(pos));
  const a=contourSwing(pitchContour(centred,sr,0,centred.length,fNom),fNom);
  const b=contourSwing(pitchContour(flat,sr,0,flat.length,fNom),fNom);
  if(a===null||b===null)return centred;
  return b<a?flat:centred;
}

function sustainLoopBuffer(kind,midi){
  const key=kind+':'+midi;
  if(key in loopBufferCache)return loopBufferCache[key];
  let result=null;
  try{
    const S=samplerFor(kind);
    const buf=S.inst&&S.inst.buffers&&S.inst.buffers[midi];
    if(buf){
      const raw=buf.getChannelData(0),sr=buf.sampleRate;
      const fNom=freqOf(midi-12);
      const period=sr/fNom;
      /* Start after the attack has settled, and stop clear of the end: the
         samples are tapered over their last sixty milliseconds so that a note
         played once does not end on a step, and a loop point found inside that
         taper would fade a little further every time round. */
      const cauda=Math.floor(sr*0.1);
      const flat=flattenPitch(raw,sr,Math.floor(buf.length*0.45),
                              buf.length-cauda,fNom);
      const d=flat||raw;
      const end=flat?flat.length:buf.length-cauda;
      // start far enough in that there is material before A to crossfade into
      let A=flat?Math.floor(sr*0.15):Math.floor(buf.length*0.5);
      while(A<end-1&&!(d[A]<=0&&d[A+1]>0))A++;             // upward zero crossing
      const W=Math.max(256,Math.floor(period*2));
      const target=end-W;
      const lo=Math.max(A+Math.floor(sr*0.3),Math.floor(target-period*3));
      if(target>lo){
        const score=e=>{let err=0;for(let i=0;i<W;i++){const x=d[e+i]-d[A+i];err+=x*x;}return err;};
        let best=target,bestErr=score(target);
        for(let e=lo;e<=target;e++){const v=score(e);if(v<bestErr){bestErr=v;best=e;}}
        const M=best-A,F=Math.min(Math.floor(sr*0.12),Math.floor(M*0.25),A);
        const out=audioCtx.createBuffer(1,M,sr);
        const o=out.getChannelData(0);
        for(let i=0;i<M;i++)o[i]=d[A+i];
        // linear, because the ends are already phase-matched: an equal-power
        // fade would bump the level where a linear one holds it
        for(let i=0;i<F;i++){const t=i/F;o[M-F+i]=d[A+M-F+i]*(1-t)+d[A-F+i]*t;}
        result=out;
      }
    }
  }catch(e){}
  loopBufferCache[key]=result;
  if(result){
    let off=0;
    try{
      const fNom=freqOf(midi-12);
      const pts=pitchContour(result.getChannelData(0),result.sampleRate,0,result.length,fNom);
      if(pts.length>=4){
        const qs=pts.map(p=>p.q).sort((a,b)=>a-b);
        const fs=pts.map(p=>p.f).sort((a,b)=>a-b);
        const cand=1200*Math.log2(fs[fs.length>>1]/fNom);
        /* Two ways for this to be a reading of nothing, and both have been seen.
           The tracker says how sure it is, and on a tone as nearly pure as the
           Hammond's it is not sure — the same test flattenPitch uses to decline.
           And the search only reaches a semitone, so a lag that drifts to the
           end of it comes back as a hundred cents: a loop is never that far off
           its own note, so a large answer is the meter failing, not the loop. */
        if(qs[qs.length>>1]>=0.7&&Math.abs(cand)<=25)off=cand;
      }
    }catch(e){}
    loopCentsCache[key]=off;
  }
  return result;
}

// A held, seamlessly looping voice. Falls back to the library's own looping if
// the buffer could not be prepared.
function startLoopedVoice(kind,sem,gain){
  /* The loop is built from the recording nearest the note, and then the whole
     loop is played at the rate that lands it on the note — a seam found at one
     pitch stays a seam at another, so nothing has to be looked for twice. */
  const q=sampleFor(kind,sem+12);
  const lb=q&&sustainLoopBuffer(kind,q.midi);
  if(!lb){
    const S=samplerFor(kind);
    if(S.ready&&q){const n=S.inst.play(q.name,audioCtx.currentTime,{gain:gain,loop:true,cents:q.cents});if(n)schedPiano.push(n);}
    return;
  }
  const now=audioCtx.currentTime;
  const src=audioCtx.createBufferSource();
  src.buffer=lb;src.loop=true;
  // the interval to the note, less whatever the finished loop was measured to
  // be off by — so the drone lands on the note however the loop was made
  const resid=loopCentsCache[kind+':'+q.midi]||0;
  src.playbackRate.value=Math.pow(2,(q.step-resid)/1200);
  const g=audioCtx.createGain();
  g.gain.setValueAtTime(0,now);
  g.gain.linearRampToValueAtTime(gain,now+0.15);   // the loop starts mid-note, so ease it in
  src.connect(g);g.connect(masterGain);src.start(now);
  liveNodes.push(src,g);
}

/* A tone switched off is switched off within one sample, and a waveform that
   stops anywhere other than at zero leaves a step — which is a click. Measured
   at the moment of the stop, the last audible sample was at 0.07 to 0.20 of
   full scale on every synthesised voice: they were all being cut mid-cycle. The
   one you hear it on is the one with real high partials — the vibraphone puts
   one three octaves up, and a sine that high cut mid-cycle is precisely the
   sound the ear is best at hearing. On a low sine the same step is a soft thud
   you take for the end.

   So nothing is stopped outright any more: every gain in the list ramps to
   silence first. Twelve milliseconds is under a frame — it still reads as
   instant — and it leaves no edge. The nodes are let go afterwards. */
const KILL_FADE=0.012;
function killNodes(list){
  if(!list.length)return;
  const doomed=list.slice();list.length=0;
  const largar=()=>doomed.forEach(n=>{
    try{n.stop&&n.stop();}catch(e){}try{n.disconnect&&n.disconnect();}catch(e){}});
  if(!audioCtx){largar();return;}
  const t=audioCtx.currentTime;
  let algum=false;
  doomed.forEach(n=>{
    const p=n&&n.gain;
    if(!p||typeof p.linearRampToValueAtTime!=='function')return;
    try{
      /* Read the envelope where it stands, then anchor it there before the ramp,
         or cancelling would jump it back to whatever it was last set to.

         Not cancelAndHoldAtTime, which is what this is for: on a parameter under
         setTargetAtTime it throws, and setTargetAtTime is exactly what the
         synthesised piano and the vibraphone decay with. The throw was silent
         and the ramp was skipped — on those two voices and no others, which is
         the pair you hear the click on. */
      const v=p.value;
      p.cancelScheduledValues(t);
      p.setValueAtTime(v,t);
      p.linearRampToValueAtTime(0,t+KILL_FADE);
      algum=true;
    }catch(e){}
  });
  if(!algum){largar();return;}
  doomed.forEach(n=>{if(n.stop){try{n.stop(t+KILL_FADE);}catch(e){}}});
  setTimeout(()=>doomed.forEach(n=>{try{n.disconnect&&n.disconnect();}catch(e){}}),
             KILL_FADE*1000+40);
}
function stopAllAudio(){
  stopBrushBed();
  killNodes(liveNodes);killNodes(schedNodes);
  schedPiano.forEach(n=>{try{n.stop();}catch(e){}});schedPiano=[];
  pendingTimeouts.forEach(t=>clearTimeout(t));pendingTimeouts=[];
}

/* ---------- continuous drone (Drone mode) ---------- */
// Sounds every selected drone note at once, so the drone can be a chord.
// Level is divided across the notes: four oscillators at full gain would clip.
function startContinuous(){
  killNodes(liveNodes);
  schedPiano.forEach(n=>{try{n.stop();}catch(e){}});schedPiano=[];
  const list=droneSemitones();
  if(!list.length)return;
  const now=audioCtx.currentTime;
  const share=1/Math.sqrt(list.length);   // equal-power, not equal-amplitude
  list.forEach(s=>{
    const freq=freqOf(s);
    if(isSampled(state.timbre)){
      const S=samplerFor(state.timbre),spec=SAMPLED[state.timbre];
      if(!S.ready)return;
      if(spec.loopForDrone){startLoopedVoice(state.timbre,s,spec.gain*share);return;}
      const q=sampleFor(state.timbre,s+12);
      const n=q&&S.inst.play(q.name,now,{gain:spec.gain*share,cents:q.cents});
      if(n)schedPiano.push(n);
      return;
    }
    if(state.timbre==='vibraphone'){buildVibraphone(freq,now,liveNodes,4,share);return;}
    const osc=audioCtx.createOscillator();
    osc.type=oscType();
    osc.frequency.value=freq;
    const g=audioCtx.createGain();
    g.gain.setValueAtTime(0,now);
    g.gain.linearRampToValueAtTime(share,now+0.02);
    osc.connect(g);g.connect(masterGain);osc.start(now);
    liveNodes.push(osc,g);
  });
}

// Selected drone notes as absolute semitones, low to high.
function droneSemitones(){
  return Object.keys(state.droneSelected)
    .map(pc=>semitone(pc,state.droneSelected[pc])).sort((a,b)=>a-b);
}

/* ---------- scheduled note (Scale / Arpeggio / Free) ---------- */
/* A vibraphone bar is undercut so that its modes land on 1 : 4 : 10 — the
   fundamental, two octaves above it, and a little over three octaves. That
   ratio is the whole sound: a piano's partials are a harmonic series and blur
   into a tone, while these three stand apart and read as struck metal. Each
   fades at its own rate, quickest at the top, which is why a vibraphone turns
   from a ping into a hum as it dies. The resonator tubes under the bars are
   what make the fundamental hold that long.

   No motor. The fans that give a vibraphone its name modulate amplitude, so
   they would not lie about pitch — but this is an app for hearing whether a
   line is in tune, and a wobble is the last thing it needs. Motor off is a
   normal way to play the instrument anyway. */
const VIBE_MODES=[
  // ratio, level, how much faster than the fundamental it fades
  [1,   1.00, 1.0],
  [4,   0.42, 2.6],
  [10,  0.14, 5.5],
];
function buildVibraphone(freq,when,bucket,decay,share){
  const lvl=share===undefined?1:share;
  VIBE_MODES.forEach(([ratio,level,fade])=>{
    const f=freq*ratio;
    if(f>18000)return;                       // above hearing: only costs cycles
    const osc=audioCtx.createOscillator();
    osc.type='sine';osc.frequency.value=f;
    const g=audioCtx.createGain();
    /* A mallet is soft, so the strike is a couple of milliseconds rather than a
       step — a step on a sine is a click, and on three sines it is three. */
    g.gain.setValueAtTime(0,when);
    g.gain.linearRampToValueAtTime(level*lvl,when+0.004);
    g.gain.setTargetAtTime(0,when+0.004,Math.max(0.04,decay/fade));
    osc.connect(g);g.connect(masterGain);
    osc.start(when);
    // three time constants is within a thousandth of silence
    osc.stop(when+0.004+Math.max(0.04,decay/fade)*3+0.05);
    bucket.push(osc,g);
  });
}

function scheduleTone(s,when,dur){
  const freq=freqOf(s);
  if(isSampled(state.timbre)){
    const S=samplerFor(state.timbre),spec=SAMPLED[state.timbre];
    if(S.ready){
      const q=sampleFor(state.timbre,s+12);
      const n=q&&S.inst.play(q.name,when,{gain:spec.gain,duration:dur,cents:q.cents});
      if(n)schedPiano.push(n);
    }
  } else if(state.timbre==='vibraphone'){
    // it rings past the note it was struck on, the way the instrument does
    buildVibraphone(freq,when,schedNodes,Math.max(0.35,dur*0.9));
  } else {
    const osc=audioCtx.createOscillator();
    osc.type=oscType();
    osc.frequency.value=freq;
    const g=audioCtx.createGain();
    const rel=Math.min(0.09,dur*0.18),atk=0.012;
    g.gain.setValueAtTime(0,when);
    g.gain.linearRampToValueAtTime(1,when+atk);
    g.gain.setValueAtTime(1,when+Math.max(atk,dur-rel));
    g.gain.linearRampToValueAtTime(0,when+dur);
    osc.connect(g);g.connect(masterGain);
    osc.start(when);osc.stop(when+dur+0.03);
    schedNodes.push(osc,g);
  }
  scheduleDisplay(s,when);
}

function scheduleDisplay(s,when){
  const d=(when-audioCtx.currentTime)*1000;
  pendingTimeouts.push(setTimeout(()=>{
    if(!state.playing)return;
    document.getElementById('current-note').textContent=nameOf(s);
    document.getElementById('current-freq').textContent=freqOf(s).toFixed(2)+' Hz';
  },Math.max(0,d)));
}

// Each beat is one of three: 'low' (the accent), 'high', or 'off'.
const ACCENT_CYCLE=['high','low','off'];   // plain -> accent -> silent
function accentFor(i){return state.accents[i]||'high';}

/* Pitch runs with weight: the accent is the highest click, the plain beat sits
   under it, and 'sub' — the off-beat tick of a subdivision — is lower still, so
   the beat still reads as the beat. ('low' and 'high' name the accent level,
   not the pitch: 'low' is the accented beat, and it is the high click.) */
const CLICK_TONE={low:{f:1400,g:1},high:{f:950,g:0.72},sub:{f:700,g:0.34}};
/* The other click. A sine is a polite sound: against a loud instrument in a
   room it is the first thing to go, and turning it up only makes a louder
   polite sound. This one keeps the same three pitches and the same weights —
   so the accent still reads as the accent — and changes what the sound is made
   of: the odd harmonics of each pitch, and a decay short enough that what
   reaches you is the edge rather than the tone. That edge is what cuts.

   The pitches are also lifted a fifth, into the range a room does least to. */
const CLICK_DIGITAL={low:{f:2100,g:1},high:{f:1430,g:0.72},sub:{f:1050,g:0.34}};
const CLICK_VOICES=['wood','digital'];
function clickVoice(){return state.clickSound==='digital'?'digital':'wood';}
function clickTone(kind){
  return (clickVoice()==='digital'?CLICK_DIGITAL:CLICK_TONE)[kind];
}
// how long the click rings; the hard one is deliberately shorter
function clickDecay(){return clickVoice()==='digital'?0.006:0.01;}
// The cross-rhythm sits below the main click and rings a little longer, so the
// two layers separate by ear even when they land together on the downbeat. Each
// layer keeps the accent above its own plain pulse.
const POLY_TONE={
  a:{low:{f:1400,g:1,d:0.011},  high:{f:950,g:0.72,d:0.010}},    // the reference layer
  b:{low:{f:660,g:0.95,d:0.022},high:{f:470,g:0.62,d:0.018}},    // lower and longer
};


function clickBuffer(f,decay,hard){
  const sr=audioCtx.sampleRate;
  const buf=audioCtx.createBuffer(1,Math.floor(sr*Math.max(0.04,decay*3)),sr);
  const d=buf.getChannelData(0);
  if(hard){
    /* A square in all but name: the fundamental and its third and fifth
       harmonics at a square's own weights. Written out rather than made with a
       square oscillator because the buffer is what everything else here uses,
       and because a square that starts at full amplitude clicks on its own
       first sample — the sum of sines starts at zero.

       Normalised to the peak it actually reaches, not to the sum of its own
       weights: dividing by 1.53 when the waveform only reaches 1.07 made the
       hard click quieter than the soft one, which is the opposite of what it
       is for. Same peak as the sine, and the difference is all in what the
       peak is made of. */
    let peak=0;
    for(let i=0;i<d.length;i++){
      const t=2*Math.PI*f*i/sr;
      d[i]=(Math.sin(t)+Math.sin(3*t)/3+Math.sin(5*t)/5)*Math.exp(-i/(sr*decay));
      if(Math.abs(d[i])>peak)peak=Math.abs(d[i]);
    }
    if(peak>0)for(let i=0;i<d.length;i++)d[i]/=peak;
    return buf;
  }
  for(let i=0;i<d.length;i++) d[i]=Math.sin(2*Math.PI*f*i/sr)*Math.exp(-i/(sr*decay));
  return buf;
}

function playClickBuffer(buf,time,gain){
  const src=audioCtx.createBufferSource();
  const g=audioCtx.createGain();g.gain.value=gain;
  src.buffer=buf;src.connect(g);g.connect(saidaDoClique());src.start(time);
  schedNodes.push(src,g);
}

/* ---------- the accompaniment ----------

   A drum kit is four sounds, and all four are noise and a sine away: a kick is
   a sine falling fast from 150Hz to 48, a snare is filtered noise with a little
   tuned body under it, a hi-hat is the same noise high-passed and cut short, a
   side-stick is a click with a ring. Sampling a real kit would have cost several
   megabytes for something the ear only needs to keep time by.

   The patterns are written on a sixteenth grid, one bar of 4/4 unless they say
   otherwise, and they simply repeat. No fills and no breaks: this is something
   to play over, not something to listen to. */
/* The kit is recorded, not synthesised. The first version made its own sounds —
   a sine falling for a kick, filtered noise for a snare and hats — and on a
   phone speaker that came to nothing: a 50Hz kick is below what the speaker can
   move, and a 7kHz hiss is barely there. All of it is Carl's own kit now, one
   stroke cut from a longer take, trimmed, tapered so the cut cannot click, and
   normalised — with a loud and a soft take of the bass drum and of the snare,
   because a ghost note is a different stroke and not a quieter one. 584KB.

   Until they are decoded the accompaniment falls back to the click, because a
   metronome that has gone quiet is worse than one that is not the sound you
   asked for. */
/* Two takes of the bass drum and of the snare, loud and soft, because that is
   how they were recorded: an accent and a ghost note are two different strokes,
   not one stroke at two volumes. A soft stroke played softly barely moves the
   head and does not sound like a loud one turned down. */
const DRUM_FILES={kick:'kick','kick-soft':'kick-soft',
                  snare:'snare','snare-soft':'snare-soft',
                  hhc:'hhc',hho:'hho',hhp:'hhp',ride:'ride',clave:'clave'};
let drumBufs=null,drumsLoading=false,drumsFailed=false;
function currentDrums(){return drumBufs;}
function loadDrums(){
  if(drumBufs||drumsLoading||drumsFailed)return;
  if(!audioCtx)return;
  drumsLoading=true;
  const names=Object.keys(DRUM_FILES);
  Promise.all(names.map(n=>fetch('vendor/drums/'+DRUM_FILES[n]+'.wav')
    .then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer();})
    .then(a=>new Promise((res,rej)=>audioCtx.decodeAudioData(a,res,rej)))))
  .then(bufs=>{
    const out={};names.forEach((n,i)=>out[n]=bufs[i]);
    drumBufs=out;drumsLoading=false;
    if(grooveOn())setStatus(tr('drums.ready','Drums loaded \u2713')),setTimeout(()=>setStatus(''),1500);
  })
  .catch(()=>{
    drumsLoading=false;drumsFailed=true;
    setStatus(tr('drums.failed','The drums could not load \u2014 the drum machine is clicking instead.'));
  });
}
function drumHit(name,t,gain){
  const bufs=currentDrums();
  const buf=bufs&&bufs[name];
  if(!buf)return false;
  const src=audioCtx.createBufferSource();
  const g=audioCtx.createGain();
  g.gain.value=gain;
  src.buffer=buf;src.connect(g);g.connect(saidaDoClique());
  src.start(t);
  schedNodes.push(src,g);
  return true;
}
/* Which hit each letter in a pattern is, and how loud it sits against the
   others. The ghost snare is the same drum played lightly, which is what a
   ghost note is; the bossa's bass drum is the bass drum. */
/* The clave is the one voice that is better made than recorded. The kit has no
   rim and no side-stick; standing in with a snare played soft gave a thud where
   a bossa wants a piece of wood, which is what a clave is: two short partials
   and no body at all. Twenty milliseconds of it. */
function woodClick(t,v){
  [[1250,0.024,0.75],[2500,0.016,0.35],[3700,0.010,0.18]].forEach(([f,dur,g])=>{
    const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
    osc.type='sine';osc.frequency.value=f;
    gain.gain.setValueAtTime(Math.max(0.0001,g*v),t);
    gain.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    osc.connect(gain);gain.connect(saidaDoClique());
    osc.start(t);osc.stop(t+dur+0.01);
    schedNodes.push(osc,gain);
  });
}
/* The second kit is made rather than recorded: a transient and a body, which is
   what a drum is. It weighs nothing, carries no licence, and it is dry and tight
   where the recorded kit is big and warm — so it is a choice, not a fallback.
   Every voice keeps content above 400Hz, which is where a phone speaker starts. */
/* Every one of these used to begin at full level in a single sample. On the
   noises that is a transient and reads as the stick; on the cymbal, which is
   six square waves, it is a step of 0.85 out of nothing, and a step is a click.
   Measured on a busy bar: thirty-four jumps over a third of full scale, the
   worst of them 1.14. A millisecond and a bit of fade-in costs nothing anyone
   can hear on a drum and leaves no edge at all. */
const DRUM_ATK=0.0013;
function drumNoise(t,o){
  const n=Math.ceil(audioCtx.sampleRate*o.dur);
  const buf=audioCtx.createBuffer(1,n,audioCtx.sampleRate);
  const d=buf.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,1.6);
  const src=audioCtx.createBufferSource();src.buffer=buf;
  const f=audioCtx.createBiquadFilter();
  if(o.bp){f.type='bandpass';f.frequency.value=o.bp;f.Q.value=o.q||1;}
  else{f.type='highpass';f.frequency.value=o.hp||4000;}
  const g=audioCtx.createGain();
  const pico=Math.max(1e-4,o.gain);
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(pico,t+DRUM_ATK);
  g.gain.exponentialRampToValueAtTime(1e-4,t+Math.max(o.dur,DRUM_ATK*2));
  src.connect(f);f.connect(g);g.connect(saidaDoClique());
  src.start(t);src.stop(t+o.dur+0.02);
  schedNodes.push(src,f,g);
}
function drumTone(t,o){
  const osc=audioCtx.createOscillator(),g=audioCtx.createGain();
  osc.type=o.type||'sine';
  osc.frequency.setValueAtTime(o.f0,t);
  if(o.f1)osc.frequency.exponentialRampToValueAtTime(o.f1,t+Math.min(o.dur,o.bend||0.05));
  const pico=Math.max(1e-4,o.gain);
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(pico,t+DRUM_ATK);
  g.gain.exponentialRampToValueAtTime(1e-4,t+Math.max(o.dur,DRUM_ATK*2));
  osc.connect(g);g.connect(saidaDoClique());
  osc.start(t);osc.stop(t+o.dur+0.02);
  schedNodes.push(osc,g);
}
// a cymbal is inharmonic: six unrelated partials and no fundamental to speak of
function drumMetal(t,gain,dur){
  [1727,2093,2609,3221,4243,5417].forEach((f,i)=>{
    drumTone(t,{f0:f,dur:dur*(1-i*0.09),gain:gain*(0.30-i*0.035),type:'square',bend:0});
  });
  drumNoise(t,{dur:dur*0.5,gain:gain*0.20,hp:7000});
}
const MACHINE={
  k:(t,v)=>{drumTone(t,{f0:125,f1:48,dur:0.30,gain:0.85*v,bend:0.055});
            drumNoise(t,{dur:0.012,gain:0.22*v,hp:1600});return true;},
  s:(t,v)=>{drumNoise(t,{dur:0.17,gain:0.42*v,bp:1750,q:0.6});
            drumTone(t,{f0:222,dur:0.10,gain:0.20*v,type:'triangle',bend:0});
            drumTone(t,{f0:314,dur:0.07,gain:0.13*v,type:'triangle',bend:0});return true;},
  g:(t,v)=>{drumNoise(t,{dur:0.05,gain:0.11*v,bp:1900,q:0.7});return true;},
  h:(t,v)=>{drumNoise(t,{dur:0.032,gain:0.20*v,bp:9000,q:0.8});
            drumNoise(t,{dur:0.016,gain:0.10*v,hp:5000});return true;},
  o:(t,v)=>{drumNoise(t,{dur:0.24,gain:0.15*v,bp:8200,q:0.7});return true;},
  d:(t,v)=>{drumMetal(t,0.55*v,2.2);return true;},   // long enough to reach the next beat at 60
  r:(t,v)=>{woodClick(t,0.9*v);return true;},
  w:(t,v,spb)=>{brushSwirl(t,v,spb);return true;},
  x:(t,v)=>{brushTap(t,v);return true;},
  // the machine has no separate foot hat; its closed hat, played shorter
  p:(t,v)=>MACHINE.h(t,0.8*v),
  b:(t,v)=>{drumTone(t,{f0:96,f1:52,dur:0.34,gain:0.80*v,bend:0.06});return true;},
};
/* Which take a written velocity asks for. The line is where the player stopped
   leaning on the drum, not a round number: below it the soft take, above it the
   loud one. */
function layer(hard,soft,v){return v<0.55?soft:hard;}
const RECORDED={
  k:(t,v)=>drumHit(layer('kick','kick-soft',v), t,0.95*v),
  s:(t,v)=>drumHit(layer('snare','snare-soft',v),t,0.80*v),
  // a ghost note is always the soft take: that is what a ghost note is
  g:(t,v)=>drumHit('snare-soft',t,0.42*v),
  h:(t,v)=>drumHit('hhc',  t,0.42*v),
  o:(t,v)=>drumHit('hho',  t,0.34*v),
  // the foot on two and four, a stroke of its own rather than a quiet closed hat
  p:(t,v)=>drumHit('hhp',  t,0.55*v),
  d:(t,v)=>drumHit('ride', t,0.80*v),
  r:(t,v)=>drumHit('clave',t,0.9*v),
  w:(t,v,spb)=>{brushSwirl(t,v,spb);return true;},
  x:(t,v)=>{brushTap(t,v);return true;},
  b:(t,v)=>drumHit(layer('kick','kick-soft',v), t,0.85*v),
};
// Which kit the letters mean right now.
function kitVoices(){return state.kit==='machine'?MACHINE:RECORDED;}
/* The grid is twelfths of a beat, because twelve divides by four and by three:
   a sixteenth lands on every third, a triplet on every fourth, and a swung
   eighth — two thirds of the way through the beat — on the eighth. A sixteenth
   grid had nowhere to put that, which is why there was no swing until now.
   Patterns written in sixteenths say so and are converted here. */
const GRID=12;
const inSixteenths=hits=>hits.map(h=>[h[0]*3,h[1],h[2]]);
// [twelfth of a beat, voice, how hard]
const GROOVES={
  rock:{label:'Rock',bars:1,hits:inSixteenths([
    [0,'k',1],[8,'k',.95],[4,'s',1],[12,'s',1],
    [0,'h',.9],[2,'h',.55],[4,'h',.8],[6,'h',.55],[8,'h',.9],[10,'h',.55],[12,'h',.8],[14,'h',.55]]),extra:inSixteenths([[11,'k',.7],[15,'g',1],[14,'o',.55]])},
  pop:{label:'Pop',bars:1,hits:inSixteenths([
    [0,'k',1],[6,'k',.8],[8,'k',.7],[4,'s',1],[12,'s',1],
    [0,'h',.8],[2,'h',.5],[4,'h',.7],[6,'h',.5],[8,'h',.8],[10,'h',.5],[12,'h',.7],[14,'o',.5]]),extra:inSixteenths([[3,'k',.6],[7,'g',1],[13,'k',.6]])},
  funk:{label:'Funk',bars:1,hits:inSixteenths([
    [0,'k',1],[3,'k',.7],[6,'k',.85],[10,'k',.75],[11,'k',.6],
    [4,'s',1],[12,'s',1],[2,'g',1],[7,'g',1],[10,'g',1],[15,'g',1],
    [0,'h',.9],[1,'h',.4],[2,'h',.6],[3,'h',.4],[4,'h',.8],[5,'h',.4],[6,'h',.6],[7,'h',.4],
    [8,'h',.9],[9,'h',.4],[10,'h',.6],[11,'h',.4],[12,'h',.8],[13,'h',.4],[14,'h',.6],[15,'h',.4]]),extra:inSixteenths([[13,'k',.7],[5,'g',1],[9,'g',1]])},
  rnb:{label:'R&B',bars:1,hits:inSixteenths([
    [0,'k',1],[6,'k',.75],[10,'k',.8],[8,'s',1],[3,'g',1],[13,'g',1],
    [0,'h',.7],[2,'h',.45],[4,'h',.6],[6,'h',.45],[8,'h',.7],[10,'h',.45],[12,'h',.6],[14,'h',.45]]),extra:inSixteenths([[14,'k',.7],[6,'g',1],[15,'o',.5]])},
  /* A shuffle is the triplet felt as two: the hat plays the beat and the last
     third of it, never the middle one, and the snare walks on two and four. It
     is written in the app's own grid of twelfths, where 0, 12, 24, 36 are the
     beats and 8, 20, 32, 44 are exactly that last third — the same places the
     jazz ride lands, played straight rather than ridden. */
  shuffle:{label:'Shuffle',bars:1,hits:[
    [0,'k',1],[24,'k',.9],
    [12,'s',1],[36,'s',1],
    [0,'h',.9],[8,'h',.5],[12,'h',.8],[20,'h',.5],
    [24,'h',.9],[32,'h',.5],[36,'h',.8],[44,'h',.5]],
    extra:[[20,'k',.6],[44,'g',1],[32,'o',.45]]},
  // The clave runs across two bars, which is what makes it a bossa and not a
  // one-bar pattern with a Latin sound.
  bossa:{label:'Bossa',bars:2,hits:inSixteenths([
    [0,'b',1],[8,'b',.85],[16,'b',1],[24,'b',.85],
    [0,'r',.9],[6,'r',.9],[12,'r',.9],[20,'r',.9],[26,'r',.9],
    [0,'h',.55],[2,'h',.4],[4,'h',.55],[6,'h',.4],[8,'h',.55],[10,'h',.4],[12,'h',.55],[14,'h',.4],
    [16,'h',.55],[18,'h',.4],[20,'h',.55],[22,'h',.4],[24,'h',.55],[26,'h',.4],[28,'h',.55],[30,'h',.4]]),extra:inSixteenths([[1,'h',.3],[3,'h',.3],[5,'h',.3],[7,'h',.3],[9,'h',.3],[11,'h',.3],[13,'h',.3],[15,'h',.3],[17,'h',.3],[19,'h',.3],[21,'h',.3],[23,'h',.3],[25,'h',.3],[27,'h',.3],[29,'h',.3],[31,'h',.3]])},
  /* Jazz: the ride carries it. A quarter on every beat, and after two and four
     the swung eighth that gives the style its name — two thirds of the way
     through the beat, not half. The hi-hat is the foot, on two and four. The
     bass drum feathers all four so quietly that it is felt rather than heard,
     which is what feathering is. No snare: a comp is a conversation, and this
     has to be the same every bar. */
  /* A brush ballad: the left hand goes round the head and the right taps the
     swing rhythm on it. Slow — try it under 90 — and there is no cymbal in it at
     all, which is the point of brushes. */
  ballad:{label:'Ballad (brushes)',bars:1,brushes:true,hits:[
    [12,'w',.9],[36,'w',.9],          // the sweep leans on two and four
    [0,'w',.35],[24,'w',.35],         // and breathes on one and three
    [0,'k',.16],[24,'k',.14]],
    extra:[[20,'x',.4],[44,'x',.4],[12,'k',.12],[36,'k',.12]]},
  swing:{label:'Jazz Swing',bars:1,hits:[
    [0,'d',.9],[12,'d',.8],[20,'d',.7],[24,'d',.85],[36,'d',.8],[44,'d',.7],
    [12,'h',.5],[36,'h',.5],
    [0,'k',.22],[12,'k',.2],[24,'k',.22],[36,'k',.2]],extra:[[8,'d',.55],[32,'d',.55],[20,'k',.16],[44,'k',.16]],extra:[[8,'d',.55],[32,'d',.55],[20,'k',.16],[44,'k',.16]]},
};
/* Everything that plays a pattern asks for it here, so a style and a hand-written
   pattern are the same thing to the scheduler. */
/* How full a style plays. Busy adds what a drummer would add — the extras are
   written into each style rather than generated, because a random hit is not a
   groove. Light takes the ghosts out and leaves the cymbals on the eighths,
   which is the same pattern with less in it. A pattern of your own is yours and
   is never thinned or filled. */
function thinHits(hits){
  // ghosts out, cymbals down to the beat: eighths would have left a rock beat
  // exactly as it was, since its hats are eighths already
  return hits.filter(h=>h[1]!=='g'&&((h[1]!=='h'&&h[1]!=='d')||h[0]%GRID===0));
}
function grooveDef(){
  // whichever of the two is chosen, for as many bars as that one was written in
  if(state.groove==='custom')
    return {label:'Custom',bars:patBars(),hits:patHits()};
  const G=GROOVES[state.groove];
  if(!G)return null;
  let hits=G.hits;
  if(state.density==='busy'&&G.extra)hits=hits.concat(G.extra);
  else if(state.density==='light')hits=thinHits(hits);
  /* Brushes and a foot on two and four: the pair a ballad is usually played
     with, and asked for rather than assumed, since brushes alone is the other
     half of the answer. A hat every bar, wherever the bar happens to be. */
  if(G.brushes&&state.balladHat){
    const add=[];
    for(let b=0;b<G.bars;b++)add.push([b*4*GRID+GRID,'p',.55],[b*4*GRID+3*GRID,'p',.55]);
    hits=hits.concat(add);
  }
  if(hits===G.hits)return G;
  return {label:G.label,bars:G.bars,hits:hits};
}
/* The accompaniment belongs to the bare metronome. In the note modes the
   metronome is there to be played against, and a kit, a mixer and a pattern
   editor in that panel were six controls deep in something you open to set a
   tempo. So there it clicks, and everything else lives in Metro. */
function grooveAllowed(){return state.mode==='metro';}
function grooveOn(){
  if(!grooveAllowed())return false;
  const G=grooveDef();
  return !!(G&&G.hits.length);
}
function grooveBars(){const G=grooveDef();return G?G.bars:1;}
/* The written styles are in four and say so; a pattern of your own is yours, so
   its bar is the bar you chose. Every place that walks a pattern — the scheduler,
   the editor, the copy between bars — counts with this rather than with a 4. */
function grooveBeatsPerBar(){return state.groove==='custom'?Math.max(1,state.sig):4;}
/* Several drums land on the same sixteenth — a kick, a hat and a ghost snare all
   at once in the funk — and at full volume that summed to 1.30 on the output,
   which clips. The whole kit is scaled to bring the loudest bar under one, and
   measured again after: 0.94, just under the plain click's 0.98. */
/* Several drums land on the same sixteenth — a kick, a hat and a ghost snare all
   at once in the funk — and at full volume that clips. The kit is scaled to
   bring the loudest bar under one; measured on the output afterwards. */
/* Brushes are not in either kit and never will be: a swirl is a hand moving on
   a head, which is noise with a shape, and a brush tap is the same noise cut
   short. Both are made here, like the clave, so they sound the same whichever
   kit is chosen. The swirl is given the length of a beat, because a swirl that
   stops before the next one is a scratch. */
function brushNoiseBuf(dur){
  const n=Math.ceil(audioCtx.sampleRate*dur);
  const buf=audioCtx.createBuffer(1,n,audioCtx.sampleRate);
  const d=buf.getChannelData(0);
  let last=0,peak=0;
  for(let i=0;i<n;i++){
    const white=Math.random()*2-1;
    /* A gentle smoothing, not a brown walk: the walk put all its energy under a
       hundred hertz, and the bandpass that shapes the brush then threw nearly
       all of it away — which is why the ballad measured five times quieter than
       the click however much gain it was given. */
    last=last*0.35+white*0.65;
    d[i]=last;
    if(Math.abs(last)>peak)peak=Math.abs(last);
  }
  // normalised, so the gain that follows means what it says
  if(peak>0)for(let i=0;i<n;i++)d[i]/=peak;
  return buf;
}
/* A brush does not stop. In jazz the hand goes round the head continuously and
   leans a little on the beat you want heard — so this is one sweep that runs for
   as long as the pattern plays, with a swell where the pattern asks for one. The
   first version made a separate wash per beat, which pulsed like a wave machine
   and was rightly called horrible. */
let brushBed=null;
/* A sweep is a continuous sound and a drum is a transient, and the two cannot be
   set against each other by peak: noise sitting at −7dB is far louder to the ear
   than a snare peaking at −1dB and gone. So it is levelled by loudness, measured
   over four bars of each style.

   The number came from the player, not from a meter: with the last figure the
   sweep was right at 5% of the fader, which means the fader was doing the work
   the level should have done. Set so that 5% lands at 60% instead — a further
   21.6dB — leaving somewhere to go in both directions. Brushes are quieter than
   any meter suggests they should be; a hand on a head is nearly nothing. */
function brushBedLevel(){return 0.00875*clickGain()*mixLevel('w');}
function startBrushBed(t){
  if(brushBed)return;
  const src=audioCtx.createBufferSource();
  src.buffer=brushNoiseBuf(2.2);      // two seconds of hand, looped: no seam to hear
  src.loop=true;
  const f=audioCtx.createBiquadFilter();f.type='bandpass';f.frequency.value=2400;f.Q.value=0.45;
  const g=audioCtx.createGain();
  g.gain.setValueAtTime(0.0001,Math.max(t-0.05,audioCtx.currentTime));
  g.gain.setTargetAtTime(brushBedLevel(),t,0.12);
  src.connect(f);f.connect(g);g.connect(saidaDoClique());
  src.start(Math.max(t-0.05,audioCtx.currentTime));
  brushBed={src,f,g};
  schedNodes.push(src,f,g);
}
/* Held down through a silence and let up again when the beats come back. Only on
   the change, so the swirls keep their own leans while it sounds. Nothing to
   cancel: a lean is already back at the bed's level before the next beat. */
let bedCalado=false;
function brushBedGate(soa,when){
  if(!brushBed){bedCalado=!soa;return;}
  if(bedCalado===!soa)return;
  bedCalado=!soa;
  brushBed.g.gain.setTargetAtTime(bedCalado?0.0001:brushBedLevel(),when,0.04);
}
function stopBrushBed(){
  bedCalado=false;
  if(!brushBed)return;
  const {src,g}=brushBed;
  brushBed=null;
  try{
    g.gain.cancelScheduledValues(audioCtx.currentTime);
    g.gain.setTargetAtTime(0.0001,audioCtx.currentTime,0.06);
    src.stop(audioCtx.currentTime+0.4);
  }catch(e){}
}
// a lean on the beat, not a new stroke
function brushSwirl(t,v,spb){
  startBrushBed(t);
  if(!brushBed)return;
  /* The velocity arriving here has already been through the click volume and the
     kit's headroom, and the bed's own level goes through the click volume too —
     multiplying by it again made the lean almost invisible. It is added, not
     multiplied: a lean of about half as much again on the beat asked for. */
  const g=brushBed.g.gain, base=brushBedLevel();
  g.setTargetAtTime(base+0.0117*v,t,0.030);
  g.setTargetAtTime(base,t+Math.min(0.22,(spb||0.6)*0.4),0.10);
}
function brushTap(t,v){
  const dur=0.075;
  const src=audioCtx.createBufferSource();src.buffer=brushNoiseBuf(dur);
  const f=audioCtx.createBiquadFilter();f.type='bandpass';f.frequency.value=1900;f.Q.value=0.8;
  const g=audioCtx.createGain();
  g.gain.setValueAtTime(Math.max(1e-4,0.95*v),t);
  g.gain.exponentialRampToValueAtTime(1e-4,t+dur);
  src.connect(f);f.connect(g);g.connect(saidaDoClique());
  src.start(t);src.stop(t+dur+0.02);
  schedNodes.push(src,f,g);
}

const KIT_HEADROOM=0.85;
// One beat's worth of the pattern, placed by time inside it. Returns false when
// there is nothing to play it with, so the beat can fall back to a click.
function scheduleGrooveBeat(t0,beat){
  const G=grooveDef();
  if(!G||!G.hits.length)return false;
  // the machine makes its own sounds; the recorded kit has to arrive first
  if(state.kit!=='machine'&&!currentDrums()){loadDrums();return false;}
  const voices=kitVoices();
  const unit=(60/state.bpm)/GRID;
  const from=(beat%(G.bars*grooveBeatsPerBar()))*GRID;
  G.hits.forEach(h=>{
    if(h[0]<from||h[0]>=from+GRID)return;
    const voice=voices[h[1]];
    const level=mixLevel(h[1]);
    const quando=t0+(h[0]-from)*unit;
    if(voice)voice(quando,h[2]*level*clickGain()*KIT_HEADROOM,60/state.bpm);
    // the cell lights at the instant its own hit sounds
    if(state.groove==='custom')schedulePatHit(h[0],h[1],quando);
  });
  return true;
}

function scheduleClick(time,kind){
  const tone=clickTone(kind);
  if(!tone)return;                       // 'off' — silent beat
  const hard=clickVoice()==='digital';
  playClickBuffer(clickBuffer(tone.f,clickDecay(),hard),time,clickGain()*tone.g);
}

function schedulePolyClick(time,kind,layer){
  const tone=(POLY_TONE[layer]||POLY_TONE.b)[kind];
  if(!tone)return;                                  // 'off' — silent pulse
  const vol=clickGain()*tone.g*(layer==='b'?polyNivel('b'):polyNivel('a'));
  /* The two layers keep their own pitches and their own lengths — that is what
     separates them by ear — and only the material changes with the choice. */
  playClickBuffer(clickBuffer(tone.f,tone.d,clickVoice()==='digital'),time,vol);
}

function polyNivel(l){
  const v=(l==='b')?state.polyVolB:state.polyVolA;
  const n=(v===undefined||v===null)?(l==='b'?0.9:1):+v;
  return Math.max(0,Math.min(1,n));
}
function setPolyVol(l,v){
  const n=Math.max(0,Math.min(1,parseFloat(v)||0));
  if(l==='b')state.polyVolB=n;else state.polyVolA=n;
  const out=document.getElementById('polyvol-'+l+'-out');
  if(out)out.textContent=Math.round(n*100)+'%';
  depoisDoFader(refreshSectionSummaries);   // same reason as the tempo's
}
function polyAccFor(layer,i){
  const arr=layer==='a'?state.poly.accA:state.poly.accB;
  return arr[i]||'high';
}
function polyCycleLen(){return state.poly.a*(60/state.bpm);}
/* ---------- which layer the notes ride on ----------
   Either of the two, or neither: set to change hands, the line plays the three
   one time round and the four the next, which is the way to learn a polyrhythm
   from the inside — you have heard both halves of it from the inside before you
   try to hold them apart. Which one it is on at this moment is kept here, so
   everything that draws or schedules asks the same question. */
let polyLado='a';
function polySegue(){
  return state.poly.notesFollow==='alt'?polyLado:state.poly.notesFollow;
}
/* How many turns of the base layer the notes stay on one side. A bar here is
   one cycle of the polyrhythm — the base is whichever count layer A has, so on
   a 5 against 7 the bar is the five. */
function followBars(){return Math.max(1,Math.min(8,state.practice.followBars|0));}
let polyCiclos=0;
function polyTrocaLado(quando){
  if(state.poly.notesFollow!=='alt')return;
  polyLado=(polyLado==='a')?'b':'a';
  /* The flip has to happen now, because this cycle is being scheduled now; what
     is drawn belongs to the moment it is heard, which is up to a lookahead
     later. */
  const atraso=(quando&&audioCtx)?Math.max(0,(quando-audioCtx.currentTime)*1000):0;
  setTimeout(()=>{marcaQuemCarrega();refreshSectionSummaries();},atraso);
}
/* Called once for every cycle about to be scheduled, before it is: the side it
   asks for is the side that cycle will be played on. */
function polyPassoCiclo(quando){
  if(state.poly.notesFollow!=='alt'){polyCiclos=0;return;}
  if(polyCiclos>=followBars()){polyCiclos=0;polyTrocaLado(quando);}
  polyCiclos++;
}

// Which subdivision is in force right now — a fixed choice, or the current
// step of the table-of-time sequence.
function subdivListOn(){return state.practice.useSubdivList&&state.practice.subdivList.length>0;}

// Silencing the off-beats would leave the figure buttons doing nothing at all
// when the metronome plays alone, so there the click always follows the figure.
/* The drone is the same case and was not covered: a held note has no rhythm of
   its own, so the click is the only thing the figure can reach. Beats only
   there meant choosing a figure and hearing nothing change, which is a question
   with one honest answer — so it is no longer asked. */
function clickFollowsFigure(){return state.clickFollowsFigure||pulseOnly();}

/* The order the figures are walked in. It used to borrow the notes' own three
   answers — Up, Down, Up-Down — and two of them were never real questions here:
   the list is one he wrote himself, so Up is the order he wrote and Down is a
   different order he could write in the same two taps. Only there and back
   cannot be written as an order, so that is the whole of what is asked: the
   sequence, or the sequence and back again. Down on an exercise saved before
   this plays in the order it was written. */
function subdivDirNow(){
  return state.practice.subdivDir==='updown'?'updown':'up';
}
function subdivOrder(){
  const l=state.practice.subdivList;
  if(l.length<2)return l.slice();
  if(subdivDirNow()==='down')return l.slice().reverse();
  /* There and back, with the figure at each end sounding once. The list used to
     end on the first figure as well as begin on it, so that eighths, triplets,
     eighths came round — but the list loops, and looping a list that starts and
     ends on the same figure plays it twice in a row at the join, which reads as
     having stuck. Eighths, triplets, sixteenths, triplets — and the next eighths
     is the one that starts the round again. The return is still there; it is
     just not written twice. */
  /* Ending on the first figure as well as beginning on it plays it twice in a
     row at the join — but only if there is a join. Running once there is none,
     and a there-and-back that never gets back has not been there and back. */
  if(subdivDirNow()==='updown')
    return l.concat(l.slice(runsOnce()?0:1,-1).reverse());
  return l.slice();
}
function currentSubdiv(){
  if(subdivListOn()){const o=subdivOrder();return o[subdivIdx%o.length];}
  return state.subdiv;
}

/* ---------- sequence building ---------- */
/* A scale's notes, with the blue note folded in where it applies. Everything
   that needs the degrees goes through here, so the toggle cannot be true in one
   place and false in another. */
function degreesOf(group,name){
  const base=SCALES[group]&&SCALES[group][name];
  if(!base)return base;
  const blue=BLUE_NOTE[name];
  if(!(state.blueNotes&&group==='pentatonic'&&blue!=null))return base;
  return base.concat([blue]).sort((a,b)=>a-b);
}
function activeDegrees(){
  // in Study list mode an empty list means nothing is selected, even if a
  // single selection is left over from before
  if(useListOn()&&!activeList().length)return null;
  const kind=playingKind();
  if(kind==='scale'&&state.scaleGroup)return degreesOf(state.scaleGroup,state.scaleName);
  if(kind==='chord'&&state.chordGroup)return CHORDS[state.chordGroup][state.chordName];
  return null;
}

// Walks an ascending, octave-repeating set. A scale and an arpeggio are the
// same walk — only the interval list is shorter.
/* How a scale is walked, beyond straight up it. Every one of these is the same
   idea — start on a degree, play a small shape from it, move up one degree and
   play it again — so they are one list rather than two features. Thirds is the
   shape [1st, 3rd]; "1 2 3" is [1st, 2nd, 3rd]. The steps are degrees of the
   scale, not semitones, which is what makes thirds thirds in any mode; over the
   chromatic, where every degree is a semitone, two degrees are a whole tone and
   the name is the shape rather than the interval. */
const SEQ_PATTERNS=[
  {k:'plain',steps:[0],          label:'As written'},
  {k:'3rds', steps:[0,2],        label:'Thirds'},
  {k:'4ths', steps:[0,3],        label:'Fourths'},
  {k:'5ths', steps:[0,4],        label:'Fifths'},
  {k:'6ths', steps:[0,5],        label:'Sixths'},
  {k:'7ths', steps:[0,6],        label:'Sevenths'},
  /* The arpeggio on every degree, walked as one line: C E G, D F A, E G B.
     A different exercise from Arpeggio mode, which plays one chord. */
  {k:'135',  steps:[0,2,4],      label:'1 3 5'},
  {k:'1357', steps:[0,2,4,6],    label:'1 3 5 7'},
  /* Anything else, written by hand. The three group shapes that used to sit
     here — 1 2 3, 1 2 3 4, 1 2 3 4 5 — are four taps away in it, which is
     cheaper than three buttons of their own. */
  {k:'custom',steps:null,        label:'Custom'},
];
function seqCustomSteps(){
  const l=state.seqCustom;
  return (Array.isArray(l)&&l.length)?l:[0];
}
function seqSteps(){
  if(state.seqPattern==='custom')return seqCustomSteps();
  const p=SEQ_PATTERNS.find(x=>x.k===state.seqPattern);
  return (p&&p.steps)?p.steps:[0];
}
/* The shape spelled out in the notes it actually produces, from whatever is
   selected — a row of buttons called "Thirds" does not tell a student that in
   C that means C E, D F, E G. */
function seqPatternSentence(){
  if(state.seqPattern==='plain')return '';
  const degrees=activeDegrees();
  if(!degrees||!degrees.length)return '';
  const rootPc=NOTES.indexOf(state.root),n=degrees.length;
  const steps=seqSteps();
  const name=k=>bareName((rootPc+degrees[((k%n)+n)%n])%12);
  const groups=[];
  for(let i=0;i<3&&i<n;i++)groups.push(steps.map(sp=>name(i+sp)).join(' '));
  return groups.join(', ')+'…';
}
/* The line is a walk over the degrees: a starting degree, and a shape played
   from it. Which degree it starts on walks up or down; the shape reaches up or
   down with it, and both turn together at the ends.

   Reversing the finished run was not the same thing, and in thirds it showed.
   Going up you play C-E, D-F, up to B-D; the C above is the top, and there the
   shape turns over — C-A, a third BELOW — and the descent has begun. Coming
   down the shape keeps reaching under, so D-B passes below the C you started
   from, and the C after it turns back over into C-E. The turn happens at the
   octave, on a note that starts a shape, and the shape is what inverts. */
function walk(baseAbs,startIdx,span,appendTop,direction){
  const n=baseAbs.length;
  if(!n)return[];
  const steps=seqSteps();
  const top=n*span+(appendTop?1:0)-1;      // the last degree a run starts on
  const at=k=>baseAbs[((k%n)+n)%n]+Math.floor(k/n)*12;
  const out=[];
  // one shape, from degree i, reaching up (+1) or down (-1)
  const shape=(i,dir)=>{
    for(let j=0;j<steps.length;j++)out.push(at(startIdx+i+dir*steps[j]));
  };
  const climb=(from,to,dir)=>{
    if(from<=to)for(let i=from;i<=to;i++)shape(i,dir);
    else for(let i=from;i>=to;i--)shape(i,dir);
  };
  /* A shape has nowhere to go past the end of the exercise: a third above the
     top C is outside the octave you asked for. So a pattern always turns there,
     and Direction says which end you set off from rather than whether it comes
     back. Only a plain scale can run one way and leap back to start again. */
  const turns=steps.length>1;
  /* The note the run turns on, sounded a second time before it sets off back.
     It is one note and not one shape: what is being practised is the turn, and
     a shape repeated at the top is a different exercise — it would also run
     past the octave the shape already turned inside.

     Both ends, not only the far one. A line that goes up and back down turns
     twice: at the top, and again at the bottom where it starts the next round —
     and that second turn is the seam between one pass and the next, so the pair
     is written at the head of the pass. Played round: ...F E D | C C D E...

     But the beginning of a run is not a turn. Nothing has come back to it yet,
     and starting an exercise on the same note twice is a stutter, not a
     figure — so the head of the FIRST pass is bare, and every pass after it
     carries the pair. runFresh is what the difference is: raised when the
     transport starts, dropped the moment the line first comes round. */
  const turnNote=k=>{if(state.repeatTurn)out.push(at(startIdx+k));};
  const headTurn=k=>{if(!runFresh)turnNote(k);};
  /* Where the two directions are two passes rather than one — each item heard
     both ways — the turn falls between them: the first half ends on the note
     the second half begins on, and the line sounds it twice however Turning
     note was answered. So the second half starts a degree in, unless twice is
     what was asked for. Only on a plain line: a shape's halves already end and
     begin a degree apart, so there is nothing there to trim. */
  const costuraDoPar=!turns&&alternationDoubles()&&(passTick%2)===1&&!state.repeatTurn;
  /* A run that comes back where it started stops one degree short of it, so that
     looping does not sound the note twice at the seam — the next round begins on
     it. A run that is about to END has no next round, and a scale that finishes
     on its second degree has not finished. So the last pass of a run that stops
     closes on the note it set off from, and only that pass. */
  const close=()=>{if(closesOnTonic()&&out.length){out.push(out[0]);seqCloses=true;}return out;};
  /* A there-and-back run through the modes ends on the second degree — the
     fourteenth pass is the dorian — so one scale step from its last note is the
     tonic the whole thing set off from. Which step is not a matter of which way
     the pass was travelling: going up it ends on the top of the dorian and going
     down on the bottom, and in both the home tonic is the neighbour below. Both
     neighbours are tried and the one that IS the tonic is taken, so the rule
     cannot be right by luck. Only where it does not already land there — one
     way, and the single-direction runs, end on a tonic by themselves. */
  const closeModes=lastK=>{
    if(!closesOnTonic()||!modesSnake()||!out.length)return out;
    const homePc=NOTES.indexOf(modesHomeNow().root);
    if(((out[out.length-1]%12)+12)%12===homePc)return out;
    for(const step of [-1,1]){
      const cand=at(lastK+step);
      if(((cand%12)+12)%12===homePc){out.push(cand);seqCloses=true;return out;}
    }
    return out;
  };
  /* A run that does not come back ends on the tonic at the end it arrived at,
     the way a plain scale does — a shape stops on its own second note, which is
     no more an ending for thirds than the second degree is for a scale. */
  const closeAt=k=>{if(closesOnTonic()){out.push(at(startIdx+k));seqCloses=true;}return out;};
  if(direction==='down'&&!turns){climb(costuraDoPar?top-1:top,0,-1);return closeModes(startIdx);}
  /* A pattern turns at the end because a shape has nowhere to go past it — but
     turning and coming back are two different things, and only Up-Down and
     Down-Up asked for the second. Up runs the shape up and stops where the shape
     runs out; Down runs it down. The last shape reaches a little past the octave,
     which is how thirds are written. */
  if(turns&&direction==='up'){climb(0,top-1,1);return closeAt(top);}
  if(turns&&direction==='down'){climb(top,1,-1);return closeAt(0);}
  if(turns&&direction==='downup'){headTurn(top);climb(top,1,-1);turnNote(0);climb(0,top-1,1);return close();}
  if(turns&&direction==='updown'){headTurn(0);climb(0,top-1,1);turnNote(top);climb(top,1,-1);return close();}
  /* There and back. The degree at each end starts a shape once — going up it is
     the one that turns the shape over, and the far end does the same on the way
     back, so nothing is played twice at the join. */
  if(direction==='updown'){headTurn(0);climb(0,top-1,1);turnNote(top);climb(top,1,-1);return close();}
  if(direction==='downup'){headTurn(top);climb(top,1,-1);turnNote(0);climb(0,top-1,1);return close();}
  climb(costuraDoPar?1:0,top,1);
  return closeModes(startIdx+top);
}

/* True while the pass being built is the last one of a run that stops at the
   end of it. The counter is raised at the seam before the pass is built, so
   during the final pass it stands one short of the round. */
function closesOnTonic(){
  if(!runsOnce()||passesDone!==roundPasses()-1)return false;
  /* And only on the last time round. Letting the phrase drift repeats the pass
     until it lands on a bar head again; putting the ending on every one of those
     sounded the tonic, then the tonic again as the repeat began. */
  const needed=state.alignPasses?1:alignmentRounds();
  return roundsInFigure>=needed-1;
}
function buildSequence(){
  if(state.mode==='free'){
    const list=Object.keys(state.freeSelected)
      .map(pc=>semitone(pc,state.freeSelected[pc])).sort((a,b)=>a-b);
    if(!list.length)return[];
    // start on the chosen root when it is one of the picked notes
    const idx=(state.freeRoot in state.freeSelected)
      ?list.indexOf(semitone(state.freeRoot,state.freeSelected[state.freeRoot])):0;
    return walk(list,Math.max(0,idx),state.freeSpan,!!state.freeTop,state.freeDirection);
  }
  const degrees=activeDegrees();
  if(!degrees)return[];
  const rootS=semitone(state.root,state.rootOct)+modesLift();
  /* An arpeggio can end on the note it began on — E G C E, the first inversion
     coming home — or stop on the last note of the chord, E G C. Both are real:
     one closes, the other leaves the chord bare. A scale always takes its
     octave; it is only a chord that has a choice to make here. */
  const appendTop=(playingKind()==='chord')?!!state.arpTop:true;
  return walk(degrees.map(d=>rootS+d),state.startDeg,state.span,appendTop,activeDirection());
}

// C8 is the top of the piano and the top of the sampled range; above it the
// Real piano goes silent and the pitch stops being a usable reference anyway.
const MAX_SEM=semitone('C',8);

function seqTopWith(overrides){
  const saved={span:state.span,rootOct:state.rootOct,freeSpan:state.freeSpan};
  Object.assign(state,overrides);
  const wasTop=modesTopReach;modesTopReach=true;
  const seq=buildSequence();
  modesTopReach=wasTop;
  Object.assign(state,saved);
  return seq.length?Math.max.apply(null,seq):0;
}
function exceedsRange(overrides){return seqTopWith(overrides)>MAX_SEM;}

// Pull the settings back into range rather than emitting notes that cannot
// sound — but grow them back toward what the user asked for as soon as the
// key allows, so the Cycle of 4ths cannot ratchet a 3-octave exercise down to
// one and leave it there.
function clampRange(){
  if(state.mode==='free'){
    while(state.freeSpan<state.freeSpanWanted&&!exceedsRange({freeSpan:state.freeSpan+1}))state.freeSpan++;
    while(state.freeSpan>1&&exceedsRange({freeSpan:state.freeSpan}))state.freeSpan--;
  } else {
    while(state.rootOct<state.rootOctWanted&&!exceedsRange({rootOct:state.rootOct+1}))state.rootOct++;
    while(state.span<state.spanWanted&&!exceedsRange({span:state.span+1}))state.span++;
    while(state.span>1&&exceedsRange({span:state.span}))state.span--;
    while(state.rootOct>ROOT_OCTS[0]&&exceedsRange({rootOct:state.rootOct}))state.rootOct--;
  }
}

function refreshSequence(){
  rebuildSpelling();
  clampStartDeg();
  clampRange();
  seqCloses=false;
  sequence=buildSequence();
  if(sequence.length&&faltaAlgo)setStatus('');
  updateAlignInfo();
  refreshSectionSummaries();
}

/* ---------- transport ---------- */
function startPlayback(){
  const ready=initAudio();
  stopAllAudio();
  ready.then(()=>{
    if(!state.playing)return;   // stopped while resuming
    if(state.mode==='drone'){
      if(droneSemitones().length){startContinuous();updateDroneReadout();}
      if(!state.metroInDrone)return;   // the drone alone, as it has always been
    }
    resetRun();                  // before the sequence, which reads it
    if(!notesSilent()){
      // every run starts at the top of the study list
      if(listEnabled()){studyIdx=0;applyListItem(activeList()[0]);renderPitchPickers();}
      refreshSequence();
    }
    nextBeatTime=audioCtx.currentTime+0.12;
    relogioVisto=null;             // the two clocks are only compared within a run
    beatIdx=0;seqIdx=0;tickCount=0;subIdx=0;roundsInFigure=0;pendingNoteLenChange=false;activeSubdiv=currentSubdiv();
    metroBars=0;metroBeats=0;metroCycles=0;grooveBeat=0;
    pendingCount=false;pendingLanding=null;resolveIn=0;resolveNote=null;
    armTempoOverTime(nextBeatTime);
    gapArm(nextBeatTime);
    beginCount();
    if(state.poly.on){polyLado='a';polyCiclos=0;buildPolyBeats();}
    if(subdivListOn())subdivIdx=0;
    if(metroScheduler)clearInterval(metroScheduler);
    metroScheduler=setInterval(schedulerTick,schedInterval);
    schedulerTick();
  });
}

// Metro mode is the metronome on its own, so notes stay silent there for the
// same reason they do under Metro only.
function notesSilent(){return state.mode==='metro';}
// Drone holds its own notes; the scheduler runs there only to keep time, so it
// plays no sequence and counts no passes.
function pulseOnly(){return notesSilent()||state.mode==='drone';}

// Subdivision ticks that one note occupies.
function ticksPerNote(sub){
  if(state.noteLen==='beat')return subTicks(sub);
  if(state.noteLen==='bar')return subTicks(sub)*state.sig;
  return 1;                       // one note per subdivision tick
}

// Ticks are uneven under swing, so a note's length is taken from the beat
// rather than counted in ticks.
function noteDuration(sub,tickDur){
  const spb=60/state.bpm;
  if(state.noteLen==='beat')return spb;
  if(state.noteLen==='bar')return spb*state.sig;
  return tickDur;
}

function gcd(a,b){while(b){const t=b;b=a%b;a=t;}return a;}

// How many rounds until the pattern's first note falls on the head of a
// subdivision group again. When the pattern length is not a whole number of
// groups the phrase precesses against the pulse — and that displacement is
// the exercise, so the metronome is never resynchronised to it.
/* The phrase, for the purpose of drifting against the bar, is the phrase — not
   the tonic tacked on the end of the last pass to finish it. Counting that note
   would change how many rounds the drift takes, and it is added because the run
   is ending, which is no time to change the arithmetic. */
let seqCloses=false;
function driftLength(){return sequence.length-(seqCloses?1:0);}
function alignmentRounds(){
  if(!driftLength())return 1;
  const t=subTicks(currentSubdiv());
  const patternTicks=driftLength()*ticksPerNote(currentSubdiv());
  return t/gcd(patternTicks,t);
}

// Where inside the subdivision group each successive round begins.
function alignmentOffsets(){
  const sub=currentSubdiv(),n=alignmentRounds(),t=subTicks(sub);
  const patternTicks=driftLength()*ticksPerNote(sub);
  const out=[];
  for(let k=0;k<n;k++)out.push((patternTicks*k)%t);
  return out;
}

function schedulePolyFlash(layer,i,when){
  const d=(when-audioCtx.currentTime)*1000;
  pendingTimeouts.push(setTimeout(()=>{
    if(!state.playing)return;
    ['#poly-row-'+layer,'#pulse-poly-'+layer].forEach(sel=>{
      document.querySelectorAll(sel+' .beat-dot')
        .forEach((el,idx)=>el.classList.toggle('active-beat',idx===i));
    });
  },Math.max(0,d)));
}

// One cycle at a time. Both layers and the notes are placed by time inside it,
// because the two grids share nothing but their start.
function schedulePolyCycle(t0){
  const P=state.poly, len=polyCycleLen();
  for(let i=0;i<P.a;i++){
    const t=t0+len*i/P.a;
    schedulePolyClick(t,polyAccFor('a',i),'a');
    schedulePolyFlash('a',i,t);
  }
  for(let i=0;i<P.b;i++){
    const t=t0+len*i/P.b;
    schedulePolyClick(t,polyAccFor('b',i),'b');
    schedulePolyFlash('b',i,t);
  }
  if(notesSilent()||!sequence.length)return;
  const n=polySegue()==='a'?P.a:P.b, dur=len/n;
  for(let i=0;i<n;i++){
    if(seqIdx>=sequence.length){seqIdx=0;advancePass();}
    if(runEnding){runEndAt=t0+len;return;}
    if(!sequence.length)return;
    scheduleTone(sequence[seqIdx],t0+dur*i,dur);
    seqIdx++;
  }
}

/* A cycle of count-in: the base layer alone, at the accents it already has, and
   nothing else. Not both layers — two layers pulling apart is the thing you are
   being counted into, not a count you can come in on — and no notes, which is
   what a count-in is for. */
function scheduleCountCycle(t0){
  const P=state.poly, len=polyCycleLen();
  for(let i=0;i<P.a;i++){
    const t=t0+len*i/P.a;
    schedulePolyClick(t,polyAccFor('a',i),'a');
    schedulePolyFlash('a',i,t);
  }
}

function polySchedulerTick(){
  if(!audioCtx||audioCtx.state!=='running')return;
  if(runEnding){if(audioCtx.currentTime>=runEndAt)endRunNow();return;}
  // a clock that jumped, or one that was frozen by the phone locking: either
  // way the cycle begins again rather than resuming in the middle of itself
  if(nextBeatTime<audioCtx.currentTime-0.5||houveInterrupcao())
    nextBeatTime=audioCtx.currentTime+0.05;
  let guard=0;
  while(nextBeatTime<audioCtx.currentTime+lookahead&&guard++<8){
    tempoOverTime(nextBeatTime,countTicks>0);
    const len=polyCycleLen();
    /* The count was being set and never paid: nothing here ever took a tick
       off it, so with a polyrhythm running the bars asked for were neither
       heard nor waited out — the notes came straight in and the counter sat
       above zero holding the ramp and the passes still. */
    if(countTicks>0){
      scheduleCountCycle(nextBeatTime);
      countTicks--;
      if(countTicks===0)seqIdx=0;       // the exercise begins on its first note
    } else {
      polyPassoCiclo(nextBeatTime);
      schedulePolyCycle(nextBeatTime);
      if(notesSilent()&&++metroCycles>=passCount()){metroCycles=0;metroPass();}
    }
    nextBeatTime+=len;
    /* A handover asked for a count-in — a new key, a new mode — and this is the
       seam it happens at. */
    if(pendingCount){pendingCount=false;beginCount(null);pendingLanding=null;}
    if(runEnding){runEndAt=nextBeatTime;break;}
  }
  pruneFinishedNodes();
}

function schedulerTick(){
  if(state.poly.on)return polySchedulerTick();
  // A suspended context has a frozen currentTime: every beat would test as
  // "not due yet" and the scheduler would deadlock after the first one.
  if(!audioCtx||audioCtx.state!=='running')return;
  if(runEnding){if(audioCtx.currentTime>=runEndAt)endRunNow();return;}
  // If the phone slept or the tab was backgrounded the audio clock jumps far
  // ahead. Without this the loop would fire a burst of catch-up beats, running
  // several passes at once and skipping whole keys of the cycle. Resync instead.
  // The frozen clock of a locked phone is the same interruption seen from the
  // other side, and gets the same answer: the bar starts again.
  if(nextBeatTime<audioCtx.currentTime-0.5||houveInterrupcao()){
    nextBeatTime=audioCtx.currentTime+0.05;
    beatIdx=0;tickCount=0;subIdx=0;
  }
  // The loop steps by subdivision, not by beat, so the guard allows up to four
  // ticks per beat.
  let guard=0,gapMudo=false;
  while(nextBeatTime<audioCtx.currentTime+lookahead&&guard++<256){
    // A figure the player picks by hand takes effect on the next beat, so it
    // never stretches the beat it lands in.
    if(subIdx===0)activeSubdiv=currentSubdiv();
    if(pendingNoteLenChange){pendingNoteLenChange=false;tickCount=0;}
    let note=null;
    // the count-in: clicks as usual, no notes, and the phrase does not begin
    // until it is paid off
    let countedThisTick=false;
    const counting=countTicks>0;
    if(counting){
      note=countTick();
    } else
    if(!pulseOnly()&&sequence.length&&tickCount%ticksPerNote(activeSubdiv)===0){
      if(seqIdx>=sequence.length){
        seqIdx=0;
        // Within a figure the pulse runs on unbroken and the phrase precesses
        // against it — that is the exercise. When the figure itself changes the
        // new one starts on this very note, with the pulse re-anchored to it:
        // the phrase leads and the bar follows, rather than waiting for a bar
        // line and leaving a hole.
        if(advancePass()||state.alignPasses){
          activeSubdiv=currentSubdiv();
          subIdx=0;beatIdx=0;tickCount=0;
        }
        if(runEnding){runEndAt=nextBeatTime+60/state.bpm;break;}
        if(pendingCount){pendingCount=false;beginCount(pendingLanding);pendingLanding=null;}
        /* If that armed a count-in, this tick is the first of it: the note it
           was about to play is the one you are being counted into, so it waits.
           Without this the first note of the new key sounded before the count
           and you came in on the second — which reads as the count-in eating
           your first beat. */
        if(countTicks>0){
          note=countTick();
          countedThisTick=true;
        }
      }
      if(!countedThisTick&&sequence.length){note=sequence[seqIdx];seqIdx++;}
    }
    const spb=60/state.bpm,sub=activeSubdiv,tickDur=spb*tickShare(sub,subIdx);
    if(note!==null)scheduleTone(note,nextBeatTime,noteDuration(sub,tickDur));
    if(subIdx===0)tempoOverTime(nextBeatTime,counting||countedThisTick);
    // A style replaces the click rather than playing over it — but not during the
    // count-in, where a click is what you want to hear.
    const groove=grooveOn()&&!(counting||countedThisTick);
    if(subIdx===0){
      /* A beat the metronome is sitting out. Everything it makes goes with it,
         the accompaniment included — half a drum kit over a hole is not silence.
         Never during the count-in: that is the one place the clicks are the
         whole point. */
      const soa=(counting||countedThisTick)?true:gapBeat(nextBeatTime,beatIdx);
      gapMudo=!soa;
      /* The page turns first. Both are timers for the same instant, so they run
         in the order they were set — and set the other way round, the light for
         the first hit of a new bar went looking for its cell in the bar that
         was still on screen and found nothing. It still turns during a gap, so
         that what comes back is on screen when it does; only the rule goes. */
      if(groove&&state.groove==='custom')schedulePatFlash(grooveBeat,nextBeatTime,soa);
      /* Brushes are a hand moving all the time, not a stroke: the sweep is one
         long sound that the beats only lean on. Left running it whispers the
         pulse straight through a gap — the one kit that never actually stops. */
      brushBedGate(soa,nextBeatTime);
      if(!soa){/* counted, not sounded */}
      else if(!groove||!scheduleGrooveBeat(nextBeatTime,grooveBeat))
        scheduleClick(nextBeatTime,accentFor(beatIdx));
      // and no dot either: a light on the beat is a metronome you can see
      scheduleFlash(soa?beatIdx:-1,nextBeatTime);
    } else if(!gapMudo&&!(groove&&(currentDrums()||state.kit==='machine'))&&clickFollowsFigure()&&accentFor(beatIdx)!=='off'){
      scheduleClick(nextBeatTime,'sub');   // a silenced beat silences its subdivisions too
    }
    tickCount++;
    nextBeatTime+=tickDur;
    subIdx++;
    if(subIdx>=subTicks(sub)){
      subIdx=0;beatIdx=(beatIdx+1)%state.sig;
      if(!counting)grooveBeat=(grooveBeat+1)%(grooveBars()*grooveBeatsPerBar());
      /* Not while it is counting. The count-in is bars of click before the
         exercise, not bars of it: counted in, a two-bar count would spend the
         first two bars of every "raise the tempo every four" on the counting. */
      if(pulseOnly()&&!counting&&!countedThisTick){
        metroBeats++;
        if(beatIdx===0)metroBars++;
        const done=state.practice.passUnit==='beat'?metroBeats:metroBars;
        if(done>=passCount()){metroBeats=0;metroBars=0;metroPass();}
        if(runEnding){runEndAt=nextBeatTime;break;}
      }
    }
  }
  pruneFinishedNodes();
}

// These arrays only existed to allow a hard stop. During a long practice run
// they would otherwise grow by two entries per click forever. The oldest are
// long finished, so dropping the references is safe and lets them be collected.
function pruneFinishedNodes(){
  if(schedNodes.length>500)schedNodes.splice(0,schedNodes.length-250);
  if(pendingTimeouts.length>500)pendingTimeouts.splice(0,pendingTimeouts.length-250);
  if(schedPiano.length>80)schedPiano.splice(0,schedPiano.length-40);
}

/* ---------- the pattern's own light ----------
   Two separate things, because they answer two questions. A thin rule over the
   bar says which bar is sounding — and where the loop is longer than what fits
   on screen, the editor turns to it, through both patterns when Both is
   playing: the straight one for its bars, the triplet one for its own, and
   round again. And each cell lights as its own hit sounds, so what you see is
   what is being played rather than where the pulse happens to be — three drums
   landing together light three cells together.

   The grid the editor is on is the grid a tap would write to, so the one you
   chose is put back the moment it stops. */
function schedulePatFlash(beat,when,soa){
  const d=(when-audioCtx.currentTime)*1000;
  pendingTimeouts.push(setTimeout(()=>patFlash(beat,soa!==false),Math.max(0,d)));
}
function schedulePatHit(pos,voice,when){
  const d=(when-audioCtx.currentTime)*1000;
  pendingTimeouts.push(setTimeout(()=>patHitLight(pos,voice),Math.max(0,d)));
}
function patHitLight(pos,voice){
  if(!state.playing)return;
  const compasso=Math.floor(pos/patBarSpan());
  /* The page is turned here rather than trusted to have been turned. This and
     the beat rule are timers for the same instant and the order they run in is
     not ours to decide; asking for the page we need makes it not matter. */
  if(patBars()>1&&patBar!==compasso){patBar=compasso;buildPatternEditor();}
  const c=document.querySelector('#pat-grid .pat-cell[data-pos="'+pos+'"][data-voice="'+voice+'"]');
  if(!c)return;
  c.classList.add('now');
  // long enough to see at any tempo, short enough not to run into the next one
  pendingTimeouts.push(setTimeout(()=>c.classList.remove('now'),110));
}
let patTempoVivo=null;                  // which beat of the bar is sounding
/* Drawn from the remembered beat rather than at the moment it changes, so that
   a rebuild — and the page turns itself, so there are plenty — puts it straight
   back instead of losing it until the next beat. */
function patPintaRisco(){
  const vivo=(patTempoVivo!=null&&state.playing);
  document.querySelectorAll('#pat-grid .pat-lanes').forEach(l=>{
    const b0=+l.dataset.b0||0, n=+l.style.getPropertyValue('--beat-n')||1;
    const cá=vivo&&patTempoVivo>=b0&&patTempoVivo<b0+n;
    l.classList.toggle('live',cá);
    if(cá)l.style.setProperty('--beat-i',String(patTempoVivo-b0));
  });
}
function patFlash(beat,soa){
  const grid=document.getElementById('pat-grid');
  if(!grid||!grid.children.length)return;             // the editor is not open
  if(!state.playing||state.groove!=='custom'){patTempoVivo=null;patPintaRisco();return;}
  const porCompasso=Math.max(1,state.sig);
  const compasso=Math.floor(beat/porCompasso)%patBars();
  if(patBars()>1&&compasso!==patBar){patBar=compasso;buildPatternEditor();}
  patTempoVivo=soa===false?null:beat%porCompasso;
  patPintaRisco();
}
function patLimpaLuz(){
  patTempoVivo=null;patPintaRisco();
  document.querySelectorAll('#pat-grid .pat-cell.now').forEach(c=>c.classList.remove('now'));
}
function scheduleFlash(i,when){
  const d=(when-audioCtx.currentTime)*1000;
  pendingTimeouts.push(setTimeout(()=>flashBeat(i),Math.max(0,d)));
}
/* Each row is counted from its own first circle. This was one flat list of every
   .beat-dot on the page, which held while the bar was the only row there was —
   with the running display drawn as well, the eleventh dot of the document is
   not the eleventh beat of anything. */
function flashBeat(i){
  if(!state.playing)return;
  ['#beats-row','#pulse-row'].forEach(sel=>{
    document.querySelectorAll(sel+' .beat-dot')
      .forEach((d,idx)=>d.classList.toggle('active-beat',idx===i));
  });
  /* Read again at the top of each bar rather than wired to every place a tempo
     can move: a ramp changes it while it runs, and this is the one moment the
     number is not being looked at. */
  if(i===0)pintaPulsoBpm();
}

function stopPlayback(){
  if(metroScheduler){clearInterval(metroScheduler);metroScheduler=null;}
  stopBrushBed();
  stopAllAudio();
  patLimpaLuz();
  // back to the first bar, which is where the pattern begins
  if(patBar!==0&&patBars()>1){patBar=0;buildPatternEditor();}
  document.querySelectorAll('.beat-dot').forEach(d=>d.classList.remove('active-beat'));
  document.getElementById('current-note').textContent='—';
  document.getElementById('current-freq').textContent='';
}

function setPlayUI(on){
  updateRotationPanelSoon();
  const b=document.getElementById('play-btn');
  b.textContent=state.mode==='ear'
    ?((!jogoOuvido||!earQ)?tr('play.start','▶ Start')
           :(earQ.answered?tr('ear.next','Next one'):tr('ear.again','▶ Play again')))
    :state.mode==='tuner'
    ?(on?tr('play.stopListening','■ Stop listening'):tr('play.listen','● Listen'))
    :(on?tr('play.stop','■ Stop'):tr('play.start','▶ Start'));
  b.classList.toggle('playing',on);
  /* the screen stays awake for as long as there is something to listen to, and
     not a moment longer — the tuner's listening counts */
  if(on)seguraEcra();else largaEcra();
  renderPulse();   // the running metronome's own display comes and goes with it
  // clears (or lights) the green "sounding now" marker on the study list
  if(state.mode==='scale'||state.mode==='arpeggio'){
    paintSetButtons('[data-scale]','scale','scale');
    paintSetButtons('[data-chord]','chord','arpeggio');
  }
}

function togglePlay(){
  // In Ear the one button is the whole loop: start, play again, next question.
  if(state.mode==='ear'){earBotao();return;}
  // In the tuner the button starts and stops the microphone; there is nothing
  // to play, and anything playing would be heard by it.
  if(state.mode==='tuner'){
    if(micStream){stopTuner();setPlayUI(false);return;}
    setPlayUI(true);
    startTuner().then(ok=>{if(!ok)setPlayUI(false);});
    return;
  }
  if(state.playing){
    state.playing=false;setPlayUI(false);stopPlayback();
    // stopped by hand: the exercise goes back to its beginning, same as ending
    resetRun();restartModesRun();
    if(!notesSilent())refreshSequence();
    return;
  }
  /* A run through the modes is one exercise, first mode to last. Stopping part
     way through and pressing Start again means starting it again, not resuming
     where it happened to be — the seven only make sense from the top. */
  restartModesRun();
  // Prime the context synchronously inside the gesture — iOS refuses to resume
  // one later, from the piano-loading callback.
  initAudio();
  if(state.mode==='drone'&&!droneSemitones().length){setStatus(tr('need.note','Pick at least one note first.'),true);return;}
  if(state.mode!=='drone'&&state.mode!=='metro'){
    refreshSequence();
    if(!sequence.length){setStatus(state.mode==='free'?tr('need.notes','Select some notes first.'):tr('need.scale','Pick a scale or chord first.'),true);return;}
  }
  // Metro plays no notes, so it must not wait on an instrument to load
  if(state.mode!=='metro'&&isSampled(state.timbre)&&!samplerReady(state.timbre)){
    const S=samplerFor(state.timbre);
    // a second press while a start is already queued would start twice
    if(S.loading&&S.queue.length){setStatus(tr('wait.samples','Starting as soon as the samples are ready...'));return;}
    loadSampler(state.timbre,()=>{state.playing=true;setPlayUI(true);startPlayback();});
    if(samplerFor(state.timbre).loading)setStatus(tr('wait.samples','Starting as soon as the samples are ready...'));
    return;
  }
  state.playing=true;setPlayUI(true);startPlayback();
}

function restartIfPlaying(){
  /* Clearing the notes mid-playback should stop, not leave a bare metronome —
     except in Metro, where a bare metronome is the whole mode. That rule was
     written for the note modes and it was stopping the metronome every time a
     cell was tapped in the pattern editor, because Metro has no notes to have
     cleared. */
  if(state.playing&&state.mode!=='drone'&&state.mode!=='metro'&&!buildSequence().length){
    state.playing=false;setPlayUI(false);stopPlayback();return;
  }
  if(state.playing){stopPlayback();startPlayback();}
}

/* What the accompaniment is made of is read fresh on every beat — the pattern,
   the kit, the density, the bar length — so changing any of it while the
   metronome runs takes effect at the next beat on its own. Restarting the
   transport for these was not just unnecessary but worse than nothing: it
   re-anchors the pulse and sends the bar back to its first beat, so writing a
   cell moved the beat under the player's hands. Nothing to do, and saying so
   here is the point. */
function liveChange(){}

/* ---------- simple controls ---------- */
/* While a fader is being moved, what its value sets off elsewhere waits.

   WebKit hands a slider's drag back to the page the moment the page is rebuilt
   under it, and the tempo's fader rebuilt three things on every step of the
   way — the ramp's own controls, every panel's summary line and the clears. So
   on the iPhone the tempo was the one fader that could be tapped to a place and
   not dragged to one, while the click's fader, which only writes a number
   beside itself, dragged as it always had.

   The tempo, the number over it and what is sounding follow the finger; the
   rest of the page catches up a fifth of a second after the finger stops. */
let faderTarde=0;
function depoisDoFader(f){clearTimeout(faderTarde);faderTarde=setTimeout(f,180);}
function updateBPM(v){
  state.bpm=parseInt(v);
  document.getElementById('bpm-display').value=v;
  tapTimes=[];
  // a ramp runs from the tempo you set, so setting one moves its starting point
  state.practice.rampFrom=state.bpm;
  depoisDoFader(()=>{buildSpeedControls();refreshSectionSummaries();});
  pintaPulsoBpm();
}
function updateVol(v){
  state.volume=parseFloat(v);
  document.getElementById('vol-out').textContent=Math.round(v*100)+'%';
  refreshSectionSummaries();
  if(masterGain)masterGain.gain.setTargetAtTime(nivelDeSaida(),audioCtx.currentTime,0.05);
}
/* The fader was linear in amplitude, which is the wrong shape for an ear.
   Measured at the output: the top third of its travel was worth 3.1 dB and the
   bottom third 12, so above about seventy per cent it appeared to do nothing —
   which is what it was reported to do. Squaring the position spreads it: the
   top third is worth 6.2 dB now and every part of the fader changes something.

   The position is what is stored and shown; the square is applied once, here,
   to everything the click makes. The default moves from 0.5 to 0.7 so that the
   app still opens at the level it opened at before — 0.7 squared is 0.49. */
function clickGain(){return state.clickVol*state.clickVol;}
function updateClickVol(v){state.clickVol=parseFloat(v);document.getElementById('click-vol-out').textContent=Math.round(v*100)+'%';}

/* Beats per bar, not a time signature. The denominator would be decoration
   here: the BPM sets the pulse and a bar is so many of them, so 7/8 and 7/4
   produce exactly the same clicks. Offering a choice that changes only a label
   is worse than not offering it. */
function setSig(n){
  state.sig=Math.max(1,Math.min(SIG_MAX,Math.round(n)||1));
  renderSigFields();
  /* A pattern of your own is written in bars of this length, so a shorter bar
     leaves hits past its end with nowhere to be. They are dropped rather than
     kept invisible: a hit you cannot see and cannot reach is worse than one
     that is gone. A longer bar simply has room to spare. */
  const span=patBars()*patBarSpan();
  const antes=state.custom.h16.length+state.custom.h12.length;
  const s16=Math.max(1,state.custom.b16||1)*patBarSpan();
  const s12=Math.max(1,state.custom.b12||1)*patBarSpan();
  state.custom.h16=state.custom.h16.filter(h=>h[0]<s16);
  state.custom.h12=state.custom.h12.filter(h=>h[0]<s12);
  if(state.custom.h16.length+state.custom.h12.length!==antes)
  buildPatternEditor();
  buildBeats();renderPolyBeats();updateAlignInfo();refreshSectionSummaries();restartIfPlaying();
}

function renderSigFields(){
  const q=document.getElementById('sig-4');
  if(!q||!q.options.length)return;
  q.value=String(state.sig);
}

// A drone has to sustain indefinitely; both piano voices decay to silence
// within seconds, so they are offered only for the note-sequence modes.
/* The sampled voices are the ones worth tuning against: they have partials, and
   it is the partials you hear beating. A sine has none, which makes it useless
   for anything but a unison or an octave — but it is a clean reference for
   exactly those, so it stays. The other waves were dropped: nobody tunes
   against a sawtooth. */
const TIMBRES=[
  {k:'piano-real', label:'Real piano',  decays:true},
  {k:'strings',    label:'Strings',     decays:false},   // looped, so it holds
  {k:'hammond',    label:'Hammond',     decays:false},   // looped, so it holds
  {k:'rhodes',     label:'Rhodes',      decays:true},
  {k:'vibraphone', label:'Vibraphone',  decays:true},
  {k:'sine',       label:'Sine',        decays:false},
];
const APP_VERSION='studio-2027-01-02a';
const DEFAULT_WAVE='sine';
// A drone is a held tone to tune against, so it opens on the voice that sounds
// like an instrument rather than a test tone. The sequence modes open on the
// piano for the same reason: it is what you would play the line on.
const DEFAULT_DRONE='strings';
// and the keyboard opens on the piano, which is what a keyboard is
const DEFAULT_KEYS='piano-real';
const WAVE_TYPES=['sine'];
// Assigning an unknown type to an oscillator throws, which would wedge the
// scheduler mid-tick; fall back rather than let one bad value stop the audio.
function oscType(){return WAVE_TYPES.indexOf(state.timbre)>=0?state.timbre:DEFAULT_WAVE;}

function availableTimbres(){
  return state.mode==='drone'?TIMBRES.filter(t=>!t.decays):TIMBRES;
}

function buildTimbreRow(){
  const row=document.getElementById('timbre-row');row.innerHTML='';
  // three voices stand in a column of their own, not a pair with a spare
  row.classList.toggle('empilhado',state.mode==='drone');
  availableTimbres().forEach(t=>{
    const b=document.createElement('button');
    b.className='timbre-btn'+(t.k===state.timbre?' active':'');
    b.textContent=timbreLabel(t.k);
    b.onclick=()=>setTimbre(t.k);
    row.appendChild(b);
  });
}

function setTimbre(t){
  state.timbre=t;
  refreshSectionSummaries();
  // remember the choice so returning to this mode family restores it
  if(state.mode==='drone')state.droneTimbre=t;
  else if(state.mode==='keys')state.keyTimbre=t;
  else state.seqTimbre=t;
  buildTimbreRow();
  if(isSampled(t)&&!samplerReady(t)&&!samplerFor(t).loading)loadSampler(t);
  if(state.playing&&state.mode==='drone')startContinuous();
}

/* ---------- home, and one mode at a time ----------
   The app opens on its name and the six ways of practising, and nothing else.
   Everything the app can do belongs to one of the six, so until one is chosen
   there is nothing true to show: no panels, no Start, no undo, no guide.

   The cost is a tap: what used to be one tap from a running app is now two from
   cold. What it buys is a screen you can read at arm's length, and panels that
   no longer share the height with a grid of six buttons. Going back is one tap
   on the name of the mode, which is why the name is a button.

   Nothing here is remembered. Coming back to the six and going in again is the
   same as opening the app — which is the rule the whole app is built on. */
let emCasa=true;
const MODE_BTN={drone:'btn-mode-drone',scale:'btn-mode-scale',arpeggio:'btn-mode-arp',
                free:'btn-mode-free',keys:'btn-mode-keys',metro:'btn-mode-metro',
                tuner:'btn-mode-tuner',ear:'btn-mode-ear'};
function modeLabel(m){
  const b=document.getElementById(MODE_BTN[m]);
  return b?b.textContent.trim():m;
}
function pintaCasa(){
  document.body.classList.toggle('home',emCasa);
  document.body.classList.toggle('pasta',pastaAberta&&!emCasa);
  /* The list of question kinds takes the screen the way the modes do, and while
     it is there the exercise's own panels are not. */
  document.body.classList.toggle('ouvido',
    !emCasa&&!pastaAberta&&state.mode==='ear'&&!state.ear.kind);
  const noOuvido=!emCasa&&!pastaAberta&&state.mode==='ear'&&!!state.ear.kind;
  document.body.classList.toggle('earx',noOuvido);
  document.body.classList.toggle('earpag',noOuvido&&!!earPag&&!jogoOuvido);
  document.body.classList.toggle('jogo',noOuvido&&jogoOuvido);
  /* The tuner is one reading and two things it is measured against, so it has
     the same two states as everything else: the reading, and a page. */
  document.body.classList.toggle('bolinhas',soBolinhas&&!emCasa&&!pastaAberta);
  const noAfinador=!emCasa&&!pastaAberta&&state.mode==='tuner';
  document.body.classList.toggle('afina',noAfinador);
  document.body.classList.toggle('afinapag',noAfinador&&!!tunerPag);
  const noTeclado=!emCasa&&!pastaAberta&&state.mode==='keys';
  document.body.classList.toggle('teclas',noTeclado);
  document.body.classList.toggle('teclaspag',noTeclado&&!!teclaPag);
  const n=document.getElementById('mode-back-name');
  /* The bar says where you are, and the arrow leaves it: in the drawer that is
     the drawer, and leaving it puts you back in the mode. */
  if(n)n.textContent=pastaAberta?tr('sec.exercises','Exercises')
    :soBolinhas?tr('beats.only','Only beats')
    :(state.mode==='tuner'&&tunerPag)?tunerNomeDaPagina()
    :(state.mode==='keys'&&teclaPag)?(teclaPag==='nota'?tr('keys.startOn','Starts on'):tr('sec.timbre','Timbre'))
    :(state.mode==='ear'&&earPag)?earNomeDaPagina()
    :(state.mode==='ear'&&state.ear.kind)?earKindLabel(state.ear.kind)
    /* The front of a mode is the mode. The bar names what you came for — the
       metronome, the drone's notes, the scale — and not the panel that holds
       it: at the front door the panel's own name is plumbing. */
    :naFrenteDoModo()?modeLabel(state.mode)
    /* A metronome reached from inside another mode is still the metronome and
       not a page called Tempo, but there it is a panel and wears the panel's
       name. */
    :(painelAberto==='metro-section'&&subPag==='tempo'&&!paginaUnica('metro-section'))
      ?soTexto(nomeDoPainel('metro-section'))
    /* and the grids behind Options are Options, named after the box that opens
       them, because there you really are one level in */
    :(nasOpcoesDoModo()
      ||(painelAberto==='metro-section'&&!subPag&&!paginaUnica('metro-section')))
      ?tr('metro.options','Options')
    :(subPag&&(painelAberto==='sec-scales'||PAGINAS[painelAberto]))?nomeDaSub()
    :(painelAberto&&state.mode==='metro')?modeLabel(state.mode)
    :(painelAberto&&paineisDoModo())?nomeDoPainel(painelAberto)
    :modeLabel(state.mode);
  const sec=document.getElementById('sec-exercises');
  if(sec)sec.style.display=(pastaAberta&&state.mode!=='tuner')?'':'none';
  const f=document.getElementById('folder-btn');
  if(f){
    // the tuner has no setup worth saving, so it has no drawer
    // neither the tuner nor ear training has a setup worth putting on a shelf
    f.style.display=(state.mode==='tuner'||state.mode==='ear'||state.mode==='keys')?'none':'';
    f.classList.toggle('vazia',exercisesDoModo().length===0&&pastasDoModo().length===0);
  }
  arrumaPaineis();
  /* Which screen this is decides where the app's own row belongs — the home
     screen keeps it at the top sideways, everywhere else it goes in the bar. */
  arrumaCabecalho();
  /* The header is not the same shape in every screen — the home screen gives
     the name the whole width, a mode gives it what is left between the buttons
     — so what fits has to be measured again on each of them. */
  fitWordmark();
  paintHelpMarks();      // the marks hang on panels, and the panels just moved
  refreshSectionSummaries();
  spreadPanelsSoon();
  if(state.mode==='keys')requestAnimationFrame(tecladoAfere);
}
function entraModo(m){
  emCasa=false;
  pastaAberta=false;
  // a mode opens on its boxes, never inside one, and never inside the last one
  limpaEstadoDoModo();
  /* Nothing is remembered between visits, the score included: coming into Ear
     is starting a round, not resuming one. */
  if(m==='ear'){earZera();state.ear.kind=null;}
  setMode(m);
  /* A mode opens on its front: the metronome, the drone's notes, the scale.
     What used to be here — a grid of boxes naming everything the mode can do —
     is Options now, and Options is a tap away on the screen you land on.

     Through abrePainel, and after setMode, not by setting the two variables by
     hand: a panel is a <details>, and the one that is open has to be opened.
     Set by hand it measured as laid out and drew nothing, because the element
     was still closed. Metro got away with it only because its page machinery
     forces its blocks open from somewhere else. */
  const frente=frenteDoModo();
  if(frente)abrePainel(frente);
  /* The tuner listens, and there is nothing to press. A mode you go to in order
     to hear yourself should be hearing you by the time it is on the screen —
     and the tap that opened it is the gesture a browser wants before it will
     open a microphone, so this is the one moment the asking is free.

     Only from here, which is a tap on the mode. The same mode restored on the
     next launch is not a tap, and a page that asks for a microphone before it
     has been touched is asking for a refusal it cannot undo. */
  if(m==='tuner')startTuner();
  const sc=document.getElementById('scroll-area');
  if(sc)sc.scrollTop=0;
  pintaCasa();
}
/* Leaving a mode stops what it was playing. Start belongs to the mode, so a
   drone left running would be a sound with nothing on the screen to stop it. */
/* Coming out to the six clears everything that was open inside a mode. It did
   not, and the metronome's boxes stayed standing behind the home screen: the
   panel was still open, so the rules that lay out a panel were still in force
   and they won against the ones that lay out the home screen. */
function limpaEstadoDoModo(){
  painelAberto=null;subPag=null;
  if(typeof earPag!=='undefined')earPag=null;
  if(typeof tunerPag!=='undefined')tunerPag=null;
  if(typeof teclaPag!=='undefined'){teclaPag=null;if(typeof tecladoSilencia==='function')tecladoSilencia();}
  if(typeof soBolinhas!=='undefined')soBolinhas=false;
  if(typeof jogoOuvido!=='undefined')jogoOuvido=false;
  document.body.classList.remove('painel','paginas','sub','notas','caixas','earx','earpag',
    'afina','afinapag','bolinhas','jogo','teclas','teclaspag');
  document.querySelectorAll('.pagina-aberta').forEach(e=>e.classList.remove('pagina-aberta'));
}
/* Home from anywhere, in one tap on the name — where Back walks one level at a
   time. Whatever was open closes, and whatever was playing stops, because
   arriving at the six modes with a metronome still running is arriving
   somewhere you did not ask for. */
function casaJa(){
  if(emCasa)return;
  if(state.playing)togglePlay();
  stopTuner();
  pastaAberta=false;
  emCasa=true;
  limpaEstadoDoModo();
  pintaCasa();
}
function voltaHome(){
  if(pastaAberta){fechaPasta();return;}
  // out of the game, back to the exercise as it was set up
  if(state.mode==='ear'&&jogoOuvido){saiDoJogo();return;}
  // inside a page of ear options, back is back to the exercise
  if(state.mode==='ear'&&earPag){earFechaPagina();return;}
  // and inside one of the tuner's, back is back to the reading
  if(state.mode==='tuner'&&tunerPag){tunerFecha();return;}
  // inside the keyboard's voice page, back is back to the keys
  if(state.mode==='keys'&&teclaPag){tecladoFechaPag();return;}
  // out of the circles, back to the page they were opened from
  if(soBolinhas){fechaBolinhas();return;}
  // inside a kind of ear question, back is back to the kinds
  if(state.mode==='ear'&&state.ear.kind){earVoltaMenu();return;}
  /* The metronome has three levels, and its front is not its boxes: the
     metronome, then Options, then one of the questions Options opens. So Back
     runs the other way round here than it does in a panel whose front is its
     box grid — out of the metronome from the metronome, and back to it from
     Options, instead of dropping you on a screen you never walked through. */
  if(painelAberto==='metro-section'&&!paginaUnica('metro-section')){
    if(subPag&&subPag!=='tempo'){fechaSub();return;}   // a question → Options
    if(!subPag){abreSub('tempo');return;}              // Options → the metronome
    // and from the metronome itself, out: on to whatever this mode's Back is
    subPag=null;
    if(paineisDoModo()){fechaPainel();return;}
  }
  // inside a page of a panel, back is back to that panel's front — and where the
  // panel is nothing but that page, back is out of the panel altogether
  if(subPag&&(painelAberto==='sec-scales'||PAGINAS[painelAberto])){
    if(paginaUnica(painelAberto)){subPag=null;fechaPainel();return;}
    fechaSub();return;
  }
  /* Out of the front of a mode is out of the mode: the notes, the scale, the
     metronome — there is nothing behind them but home. Checked before the rule
     under it, which would otherwise drop you on Options, a screen you did not
     walk through to get here. */
  if(painelAberto&&painelAberto===frenteDoModo()){
    subPag=null;
  } else
  // and inside a panel, back is back to the mode's boxes
  if(painelAberto&&paineisDoModo()){fechaPainel();return;}
  else
  /* And out of Options is back to the front. Options is one level in now, so
     closing it cannot be leaving the mode — that would strand you with no way
     back to the thing you came for. */
  if(nasOpcoesDoModo()){abrePainel(frenteDoModo());return;}
  if(state.playing)togglePlay();
  stopTuner();
  emCasa=true;
  limpaEstadoDoModo();
  pintaCasa();
}

/* ---------- the drawer ----------
   The saved exercises stopped being a panel among the panels: a drawer is not
   a setting of the mode, it is where a session begins and ends. The folder in
   the header takes you there, the whole screen is the drawer, and the bar at
   the top brings you back to the mode you were in. */
let pastaAberta=false;
/* ---------- a page inside a panel ----------
   The root, and each family of scales or chords, is a page of its own: you tap
   a box and the page it opens replaces what you were looking at. Nothing folds
   and nothing scrolls, which on a phone is the difference between a target and
   a guess. */
let subPag=null;
function abreSub(k){
  subPag=k;
  arrumaEscalas();arrumaPaginas();pintaCasa();
  const sc=document.getElementById('scroll-area');
  if(sc)sc.scrollTop=0;
}
/* Everything else the metronome can do. It is one tap from the metronome and
   one tap back, and it is a box rather than a word in a corner because on this
   screen a box is what a thing you can press looks like. */
/* The one way to everything the mode can also do, from the front of the mode.
   Where the front is a panel with pages of its own — the metronome — Options
   is that panel's own grid, so closing the page is enough. Where the front is
   the panel itself — the drone's notes, the scale, the free set — Options is
   the mode's grid, which means closing the panel. One box, one name, two
   depths: the user is told neither and should not have to care. */
/* The first of those two depths does not belong to the front. A page open
   inside a panel that has pages of its own is a page you leave by showing that
   panel's grid, in whatever mode the panel was opened from — and the metronome
   is the mode's front in Metro alone. Asking for the front before doing
   anything meant the box that leads to the rest of the metronome answered only
   there: in Drone, Scale, Arpeggio and Free, where the metronome is one panel
   among several, it did nothing at all. Carl, 02-01-2027: "as opcoes do
   metronomo nao funcionam sem ser no metronomo a solo. nao abrem." */
function abreOpcoesDoModo(){
  if(subPag&&PAGINAS[painelAberto]){fechaSub();return;}
  const frente=frenteDoModo();
  if(!frente||painelAberto!==frente)return;
  if(subPag){fechaSub();return;}
  if(paineisDoModo())fechaPainel();
}
function fechaSub(){
  if(!subPag)return;
  subPag=null;
  arrumaEscalas();arrumaPaginas();pintaCasa();
}
function nomeDaSub(){
  if(PAGINAS[painelAberto])return nomeDaPagina();
  if(subPag==='root')return tr('sec.root','Root');
  const d=document.querySelector('details.fam[data-fam="'+subPag+'"]');
  const t=d&&d.querySelector('summary>span[data-t]');
  return t?t.textContent.trim():'';
}
/* What is on the screen inside the Scales panel: its front, the twelve notes,
   or one family. Everything is built as it always was — this only decides what
   is looked at. */
/* A page that does not fill the screen sits in the middle of it. The seven modes
   of the major scale are seven buttons and half a screen, and half a screen of
   nothing under them reads as a list cut short — where they do not fill it they
   are centred in it. A page that is taller than the screen is left alone: it
   has to scroll, and a scrolling page starts at the top. */
/* Centred by the room above it, not by making the page a flex box.

   It was a flex column with justify-content:center, and on iOS that is the one
   thing a fader cannot live inside: a slider drawn by the app rather than by
   the browser loses its own hit-testing when it is laid out as a flex item that
   way — it can be tapped to a place and not dragged to one. Which is what
   happened, and only ever where the page fitted: turn the polyrhythm on, or
   start the exercise, and the page grows past the screen, the centring goes,
   and the same faders drag. The mixer fitted, so it never dragged.

   A page that fits is short of the screen by a known number of pixels. Half of
   them above it puts it in the middle just as well, and leaves everything in it
   laid out the way it is everywhere else. */
function centraSeCabe(){
  const sc=document.getElementById('scroll-area');
  if(!sc)return;
  sc.style.paddingTop='';
  document.body.classList.remove('centra-pagina');
  if(!document.body.classList.contains('sub'))return;
  if(document.body.classList.contains('estica-chain'))return;
  if(document.body.classList.contains('bolinhas'))return;
  /* The room is what is left under the page, and scrollHeight cannot say: it is
     never less than the box it is measured in. What the page actually reaches
     is where the lowest thing on it ends. */
  const caixa=sc.getBoundingClientRect();
  let fundo=caixa.top;
  [...sc.children].forEach(e=>{
    if(!e.offsetParent)return;
    const b=e.getBoundingClientRect().bottom;
    if(b>fundo)fundo=b;
  });
  const livre=caixa.bottom-fundo;
  if(livre>1&&sc.scrollTop===0){
    sc.style.paddingTop=Math.round(livre/2)+'px';
    document.body.classList.add('centra-pagina');
  }
}
function arrumaEscalas(){
  const dentro=(painelAberto==='sec-scales');
  /* A page belongs to a panel: leaving the panel closes it. Only where the
     panel it belongs to is this one — the other panels have pages of their own
     and this was closing them too. */
  if(!dentro&&subPag&&!PAGINAS[painelAberto])subPag=null;
  const mostra=(id,v)=>{const e=document.getElementById(id);if(e)e.style.display=v?'':'none';};
  const naFrente=dentro&&!subPag;
  mostra('root-box',naFrente);
  mostra('fam-row',naFrente);
  /* Options travels with the front of the mode, so it comes and goes with the
     families — inside one, Back is already the way out and a second one would
     be two doors side by side. */
  mostra('scales-opts-line',naFrente&&frenteDoModo()==='sec-scales');
  mostra('root-cap-line',dentro&&subPag==='root');
  mostra('root-row',dentro&&subPag==='root');
  const listas=state.mode==='arpeggio'?'arp-lists':'scale-lists';
  ['scale-lists','arp-lists'].forEach(id=>mostra(id,dentro&&!!subPag&&subPag!=='root'&&id===listas));
  document.querySelectorAll('details.fam').forEach(d=>{
    const minha=d.dataset.fam===subPag;
    d.style.display=minha?'':'none';
    d.open=minha;
  });
  const info=document.getElementById('pitch-info');
  if(info)info.style.display=(dentro&&!subPag)?'':'none';
  document.body.classList.toggle('sub',dentro&&!!subPag);
  document.body.classList.toggle('notas',dentro&&subPag==='root');
  if(naFrente)buildFamRow();
  const big=document.getElementById('root-big');
  if(big)big.textContent=bareName(NOTES.indexOf(state.root));
  centraSeCabe();
}
/* One box per family, saying what is chosen inside it — so the front of the
   panel answers "which scale is this?" without opening anything. */
function buildFamRow(){
  const row=document.getElementById('fam-row');
  if(!row)return;
  row.innerHTML='';
  const arp=state.mode==='arpeggio';
  const grupo=arp?'arp-lists':'scale-lists';
  document.querySelectorAll('#'+grupo+' details.fam').forEach(d=>{
    const fam=d.dataset.fam;
    const t=d.querySelector('summary>span[data-t]');
    const b=document.createElement('button');
    b.className='panel-box';b.type='button';
    const nome=document.createElement('span');
    const titulo=t?t.textContent.trim():fam;
    nome.textContent=titulo;
    /* The one thing the front of the panel has to answer — which family holds
       what is being played — is worn rather than written. */
    const escolhida=arp?(state.chordGroup===fam):(state.scaleGroup===fam);
    if(escolhida)b.classList.add('tem');
    const dentro=arp?chordLabel(state.chordName):scaleLabel(state.scaleName);
    b.setAttribute('aria-label',escolhida?titulo+' — '+dentro:titulo);
    b.appendChild(nome);
    b.onclick=()=>abreSub(fam);
    row.appendChild(b);
  });
  travaCaixasSoon();
}
/* Choosing puts you back where you chose from — unless a study list is being
   built, where the whole point is to tap several. */
document.addEventListener('click',e=>{
  if(!subPag)return;
  /* Any button on the page, whatever it is called: the twelve notes are
     tonic-btn and the scales are pick-btn, and both are choices. */
  const b=e.target&&e.target.closest&&e.target.closest('button');
  if(!b)return;
  if(b.classList.contains('panel-clear'))return;
  const defs=PAGINAS[painelAberto];
  if(defs){
    /* A page is one question, so answering it puts you back — except where the
       answer is made of several taps, as the degrees of a shape of your own are. */
    const pag=defs.find(d=>d.k===subPag);
    if(!pag||pag.fica)return;
    if(!b.closest('#'+painelAberto))return;
    /* And where the panel is nothing but this page, answering leaves the panel:
       going "back" to a front made of one box is going back to nothing. */
    if(paginaUnica(painelAberto)){setTimeout(()=>{subPag=null;fechaPainel();},0);return;}
    setTimeout(fechaSub,0);
    return;
  }
  if(!b.closest('#root-row')&&!b.closest('details.fam'))return;
  if(b.closest('details.fam')&&useListOn())return;
  setTimeout(fechaSub,0);
},true);

/* ---------- the light of a tap ----------
   One listener for the whole app rather than a handler per button: the rows are
   rebuilt constantly — every family, every page, every option box — and a light
   that had to be wired on would be lost each time one was. The point of contact
   is written onto the button as two percentages and the animation is CSS's. */
const ACENDE='.panel-box,.root-box,.mode-btn,.pick-btn,.tonic-btn,.theme-btn,.note-btn,.timbre-btn';
document.addEventListener('pointerdown',e=>{
  const b=e.target&&e.target.closest&&e.target.closest(ACENDE);
  if(!b||b.disabled)return;
  const r=b.getBoundingClientRect();
  if(!r.width||!r.height)return;
  b.style.setProperty('--px',((e.clientX-r.left)/r.width*100).toFixed(1)+'%');
  b.style.setProperty('--py',((e.clientY-r.top)/r.height*100).toFixed(1)+'%');
  /* Taking the class off and reading a layout property back is what makes a
     second tap on the same button light again: without it the animation is
     already finished and the browser has nothing to restart. */
  b.classList.remove('acende');
  void b.offsetWidth;
  b.classList.add('acende');
},true);
document.addEventListener('animationend',e=>{
  if(e.animationName==='acende'&&e.target&&e.target.classList)
    e.target.classList.remove('acende');
},true);

/* ---------- the same law, panel by panel ----------
   A panel is a front of boxes and a page behind each of them. Which pages a
   panel has is written here and nowhere else: a name, the block it shows, what
   the box says underneath, and when the question exists at all. Everything is
   built exactly as it always was — this decides only what is looked at. */
/* ---------- what has been changed, and what it was changed to ----------
   A box says its name alone while it holds what the app opened with. Move
   anything inside it and the box says so: it wears the mode's colour and writes
   the value underneath. So a screen of boxes is clean when nothing has been
   touched, and after an hour's work it is the list of what was touched — which
   is the question "what did I change?" answered without opening anything.

   The comparison is against the same snapshot Clear this mode puts back, so a
   box stops being marked exactly when a clear would do nothing to it. */
const fresco=()=>METRO_FRESH||{};
const frescoP=()=>((METRO_FRESH||{}).p||{});
const frescoG=()=>METRO_FRESH_G||{};
const dif =(...ks)=>()=>ks.some(k=>!igual(state[k],fresco()[k]));
const difP=(...ks)=>()=>ks.some(k=>!igual(state.practice[k],frescoP()[k]));
const difG=(...ks)=>()=>ks.some(k=>!igual(state[k],frescoG()[k]));
const ou=(...fs)=>()=>fs.some(f=>f());
/* Two of the folds inside the metronome already write a line of their own for
   when they are closed. A box asks the same question, so it reads the same
   answer rather than growing a second copy of it that can drift. */
function resumoDe(id){
  const el=document.getElementById(id);
  return el?el.textContent.replace(/^·\s*/,'').trim():'';
}
/* The same words their own buttons wear. */
function tempoModeLabel(){
  const k=state.practice.tempoMode;
  return k==='up'?tr('dir.up','Up'):k==='down'?tr('dir.down','Down')
        :k==='ramp'?tr('speed.rampMode','Ramp'):tr('common.off','Off');
}
function gapModeLabel(){
  const k=state.practice.gapMode;
  return k==='light'?tr('gap.light','Light'):k==='normal'?tr('gap.normal','Normal')
        :k==='heavy'?tr('gap.heavy','Heavy'):tr('common.off','Off');
}
const PAGINAS={
  'sec-range':[
    {k:'oct',   bloco:'oct-block',      nome:()=>tr('octaves','Octaves'),
     mexeu:dif('span','spanWanted'),
     diz:()=>tr('range.octaves',{one:'{n} octave',other:'{n} octaves'},{n:state.span})},
    {k:'dir',   bloco:'dir-block',      nome:()=>tr('direction','Direction'),
     mexeu:dif('direction'),
     diz:()=>dirLabel(state.direction)},
    {k:'oct0',  bloco:'startoct-block', nome:()=>tr('start-octave','Start Octave'),
     mexeu:dif('rootOct','rootOctWanted'),
     diz:()=>String(state.rootOct)},
    {k:'deg',   bloco:'startdeg-block',
     nome:()=>(playingKind()==='chord'?tr('sec.inversion','Inversion'):tr('start-on','Start On')),
     /* There is nothing to start on until something has been chosen to play:
        the box opened onto an empty screen. */
     quando:()=>!!activeDegrees(),mexeu:dif('startDeg'),
     diz:()=>{const d=activeDegrees();return d?String(state.startDeg+1):'';}},
    {k:'top',   bloco:'arptop-line',    nome:()=>tr('arp.top','Top note'),
     quando:()=>playingKind()==='chord',mexeu:dif('arpTop'),
     diz:()=>state.arpTop?tr('arp.withTop','Come home'):tr('arp.noTop','Stop on the chord')},
    {k:'turn',  bloco:'turn-line',      nome:()=>tr('turn.note','Turning note'),
     quando:()=>turnsBothWays(state.direction),mexeu:dif('repeatTurn'),
     diz:()=>state.repeatTurn?tr('turn.twice','Twice'):tr('turn.once','Once')},
  ],
  'sec-freerange':[
    {k:'oct',  bloco:'freeoct-block', nome:()=>tr('octaves','Octaves'),
     mexeu:dif('freeSpan','freeSpanWanted'),
     diz:()=>tr('range.octaves',{one:'{n} octave',other:'{n} octaves'},{n:state.freeSpan})},
    {k:'dir',  bloco:'freedir-block', nome:()=>tr('direction','Direction'),
     mexeu:dif('freeDirection'),diz:()=>dirLabel(state.freeDirection)},
    {k:'top',  bloco:'free-top-line', nome:()=>tr('arp.top','Top note'),
     mexeu:dif('freeTop'),
     diz:()=>state.freeTop?tr('arp.withTop','Come home'):tr('arp.noTop','Stop on the chord')},
    {k:'turn', bloco:'free-turn-line',nome:()=>tr('turn.note','Turning note'),
     quando:()=>turnsBothWays(state.freeDirection),mexeu:dif('repeatTurn'),
     diz:()=>state.repeatTurn?tr('turn.twice','Twice'):tr('turn.once','Once')},
  ],
  'sec-progress':[
    {k:'pat',   bloco:'seqpat-block',   nome:()=>tr('seq.pattern','Pattern'),
     quando:()=>state.mode==='scale',fica:true,mexeu:dif('seqPattern','seqCustom'),
     diz:()=>lab('seqpat',state.seqPattern,state.seqPattern)},
    {k:'tour',  bloco:'modestour-block',nome:()=>tr('modes.tourLabel','The run'),
     quando:()=>modesRunOn()&&modesSnake(),mexeu:difP('modesTour')},
    {k:'root',  bloco:'rootmove-block', nome:()=>tr('root-movement','Root Movement'),
     mexeu:difP('rootMove'),
     diz:()=>lab('rootmove',state.practice.rootMove,state.practice.rootMove)},
    {k:'both',  bloco:'bothways-line',  nome:()=>tr('updown.means','Up-Down means'),
     quando:()=>passesAlternate(),mexeu:dif('bothWays'),
     diz:()=>state.bothWays?tr('updown.each','Each both ways'):tr('updown.alternate','Alternate')},
    {k:'rep',   bloco:'repeat-block',   nome:()=>tr('repeat','Repeat'),
     mexeu:difP('repeat'),
     diz:()=>runsOnce()?tr('sum.once','one round'):tr('repeat.loop','Loop')},
  ],
  /* The metronome: ten things it can do, each a page. What is not there is not
     hidden, it is absent — the bar under a polyrhythm, the accompaniment
     outside Metro, the dropout where there is no pulse to drop out of. */
  'metro-section':[
    /* The tempo and the bar are one page. They were two, and the circles — the
       only thing on the metronome you look at rather than press — were behind
       the second of them, which is a page you open to set the accents and close
       again. Tempo, bar length, the circles and the click's own sound are what
       a metronome is. */
    /* This page is the front of the metronome, so the way to the rest of it
       travels with it: the Options box is the last block on every version of
       this page, whichever way the polyrhythm is set. */
    {k:'tempo', blocos:()=>(state.poly.on
       ?['tempo-block','poly-block','beats-only-line','click-block']
       :['tempo-block','sig-block','beats-only-line','click-block'])
       .concat(['metro-opts-line']),
     nome:()=>tr('tempo','Tempo'),fica:true,
     /* accentsTouched, not the accents themselves: the default downbeat differs
        between Metro and the note modes, so comparing the array marked the box
        the moment the mode was entered. */
     /* clickSound is no longer one of these: the sound left this page for a
        box of its own, and a page is marked by what it still holds. */
     mexeu:ou(dif('bpm','clickVol','sig','accentsTouched'),
              dif('poly','polyVolA','polyVolB'),difP('followBars')),
     diz:()=>tr('sum.bpm','{n} BPM',{n:state.bpm})+' · '
            +(state.poly.on?tr('sum.against','{a} against {b}',{a:state.poly.a,b:state.poly.b})
                           :tr('sum.beatsPerBar','{n} beats per bar',{n:state.sig}))},
    /* In Drone the click is asked for rather than assumed, and with the panel in
       boxes that question needed a box: it lives in the metronome's own block
       and would otherwise have been hidden with everything else. */
    /* The one box in the metronome that is not a question. Whether there is a
       click over the drone at all has two answers and no page worth opening for
       them: the box is the switch, and says which way it is by wearing the
       mode's colour the way every box does when it has been moved. */
    {k:'ondrone',bloco:'metro-on-block',nome:()=>tr('over-the-drone','Over the drone'),fica:true,
     quando:()=>state.mode==='drone',mexeu:dif('metroInDrone'),
     alterna:()=>{
       state.metroInDrone=!state.metroInDrone;
       buildMetroOnRow();
       buildPagRow();
       refreshSectionSummaries();
       restartIfPlaying();
     },
     diz:()=>state.metroInDrone?tr('common.on','On'):tr('common.off','Off')},
    /* Which click, as a question of its own. Carl, 29-12-2026: "no metronomo
       passar o tipo de som para as opções." */
    {k:'som',   bloco:'clicksound-block',nome:()=>tr('click.sound','Sound'),fica:true,
     mexeu:dif('clickSound'),
     diz:()=>clickVoice()==='digital'?tr('click.digital','Digital'):tr('click.wood','Wood')},
    {k:'sub',   bloco:'subdiv-block',  nome:()=>tr('subdivision','Subdivision'),fica:true,
     quando:()=>!(state.poly.on||(grooveOn()&&pulseOnly())),
     mexeu:ou(dif('subdiv','clickFollowsFigure'),difP('useSubdivList','subdivList','subdivDir')),
     diz:()=>subdivLabel(currentSubdiv())},
    {k:'acc',   bloco:'groove-block',  nome:()=>tr('accompaniment','Drum machine'),fica:true,
     quando:()=>grooveAllowed()&&!state.poly.on,
     mexeu:difG('groove','kit','density','balladHat'),
     diz:()=>state.groove==='click'?tr('groove.click','Click'):grooveLabel(state.groove)},
    /* Reached from inside the drum machine, not from a box beside it. dentroDe
       and not quando:false — a page that fails its own quando is closed the
       moment you open it, which would make the button inside the machine do
       nothing at all. The page exists; it is only the grid that leaves it out. */
    {k:'pat',   bloco:'pattern-block', nome:()=>tr('pattern','Pattern'),fica:true,
     dentroDe:'acc',
     quando:()=>grooveAllowed()&&!state.poly.on,
     mexeu:difG('custom'),diz:()=>resumoDe('pat-sum')},
    {k:'mix',   bloco:'mixer-block',   nome:()=>tr('mixer','Mixer'),fica:true,
     quando:()=>grooveAllowed()&&!state.poly.on,
     mexeu:difG('mix'),diz:()=>resumoDe('mix-sum')},
    {k:'speed', bloco:'speed-block',   nome:()=>tr('tempo-change','Tempo Change'),fica:true,
     /* rampFrom is not a setting: it is where the ramp starts from, written by
        every change of tempo, and it was marking this box whenever the tempo
        moved. */
     mexeu:difP('tempoMode','tempoStep','tempoEvery','rampTo','rampMinutes'),
     diz:()=>tempoModeLabel()},
    {k:'count', bloco:'count-block',   nome:()=>tr('count-in','Count In'),fica:true,
     quando:()=>state.mode!=='drone',mexeu:dif('countBars','countWhen'),
     diz:()=>state.countBars?tr('sum.bars',{one:'{n} bar',other:'{n} bars'},{n:state.countBars}):tr('common.off','Off')},
    /* The metronome's own. Over a drone there is nothing to keep time against
       while the click is away — the held note goes on holding — so the silence
       tests nothing and the box was weight. */
    {k:'gap',   bloco:'gap-block',     nome:()=>tr('gap.title','Dropout'),fica:true,
     quando:()=>state.mode==='metro',
     mexeu:difP('gapMode','gapMinutes','gapKeepOne'),
     diz:()=>gapModeLabel()},
    {k:'pass',  bloco:'pass-block',    nome:()=>tr('advance-every','Advance Every'),fica:true,
    /* With a polyrhythm on this is how often the notes change layer, so it
       belongs on the screen there too. */
     quando:()=>pulseOnly(),mexeu:difP('passCount','passUnit'),
     diz:()=>passLabel()},
  ],
  /* Note Length — a note lasting a figure, a beat or a whole bar — is gone. The
     figure already says how long a note is, which is what the table of time is
     for, and answering it twice only made the two disagree. Every line now
     takes the figure, which is what it took by default. */
  'sec-rhythm':[
    {k:'align', bloco:'align-block',    nome:()=>tr('phrase-alignment','Phrase Alignment'),
     mexeu:dif('alignPasses'),
     diz:()=>state.alignPasses?tr('align.restartEach','Restart each round'):tr('align.drift','Let it drift')},
  ],
};
/* In Metro the metronome is not a panel of the exercise, it is the exercise,
   and ten boxes want an order you can reason about. Everything that is about
   time comes first — the tempo, the figure, the tempo moving, the count, the
   silences, how often it moves on — and the band comes after it: the style, the
   pattern it plays and the levels it plays at. Elsewhere the metronome is one
   panel among several and keeps the order it has always had. */
const ORDEM_METRO=['tempo','ondrone','sub','som','speed','count','gap','pass','acc','pat','mix'];
function paginasDoPainel(){
  const defs=PAGINAS[painelAberto];
  if(!defs)return null;
  const vis=defs.filter(d=>!d.quando||d.quando());
  if(painelAberto!=='metro-section'||state.mode!=='metro')return vis;
  const onde=k=>{const i=ORDEM_METRO.indexOf(k);return i<0?ORDEM_METRO.length:i;};
  return vis.slice().sort((a,b)=>onde(a.k)-onde(b.k));
}
/* A few keys carry their own markup, because in the markup they fill a whole
   element and not a word — 'bar' is a section label wrapped in a span. Written
   into a box as text, that span was read out literally: the Metronome's second
   box said <span class="section-label">Takt</span> in German. A name on a box is
   a name, so it is taken as words. */
function soTexto(s){return String(s==null?'':s).replace(/<[^>]*>/g,'').trim();}
/* A panel with one page in it is a box that opens a box. Phrasing has one
   question left now, and asking it took two taps and two screens, the first of
   which said nothing the box behind it had not already said. Where a panel has
   exactly one page, tapping the panel asks its question: the page opens with
   it, the screen keeps the panel's own name — which is the name on the box that
   was tapped — and Back goes where Back from the panel would have gone. */
function paginaUnica(id){
  const defs=PAGINAS[id];
  if(!defs)return null;
  const vis=defs.filter(d=>!d.quando||d.quando());
  return vis.length===1?vis[0].k:null;
}
function nomeDaPagina(){
  const defs=paginasDoPainel();
  const d=defs&&defs.find(x=>x.k===subPag);
  if(d&&paginaUnica(painelAberto))return soTexto(nomeDoPainel(painelAberto));
  return d?soTexto(d.nome()):'';
}
/* Everything in the panel goes away; the page's own block comes back, and with
   it whatever wraps it. What is on the screen is one question. */
function arrumaPaginas(){
  const defs=PAGINAS[painelAberto];
  const row=document.getElementById('pag-row');
  /* The drawer is a screen of its own, not a panel with pages in it. In Metro
     the metronome's panel is pinned open, so the body still carried 'paginas'
     while the drawer was up — and the rule that decides which block a page
     shows was hiding the drawer's own name field and its two buttons. There was
     no way to save anything in Metro at all. */
  if(pastaAberta){
    if(row)row.style.display='none';
    document.body.classList.remove('paginas','sub','estica-chain','centra-pagina');
    document.querySelectorAll('.pagina-aberta').forEach(e=>e.classList.remove('pagina-aberta'));
    document.querySelectorAll('.unica,.pilha').forEach(e=>{e.classList.remove('unica');e.classList.remove('pilha');});
    document.querySelectorAll('.estica').forEach(e=>e.classList.remove('estica'));
    olhaPagina(false);
    return;
  }
  if(!defs){
    if(row)row.style.display='none';
    document.body.classList.remove('paginas');
    document.querySelectorAll('.pagina-aberta').forEach(e=>e.classList.remove('pagina-aberta'));
    /* And the marks a page left behind go with it. This panel has no pages, so
       whatever the last one measured is no longer true — left standing, the
       chain that makes one question fill the screen was still on while a panel
       of boxes was being shown. */
    olhaPagina(false);
    document.querySelectorAll('.unica,.pilha').forEach(e=>{e.classList.remove('unica');e.classList.remove('pilha');});
    document.querySelectorAll('.estica').forEach(e=>e.classList.remove('estica'));
    document.body.classList.remove('estica-chain');
    centraSeCabe();
    return;
  }
  const body=document.querySelector('#'+painelAberto+'>.sec-body');
  if(!body||!row)return;
  /* The boxes go to the top of the panel — under the running pulse where there
     is one, because the metronome's own display belongs above everything it can
     be asked to change while it plays. */
  const pulso=document.getElementById('pulse-wrap');
  const antes=(pulso&&pulso.parentNode===body)?pulso.nextSibling:body.firstChild;
  if(row.parentNode!==body||row.previousElementSibling!==(pulso&&pulso.parentNode===body?pulso:null))
    body.insertBefore(row,antes);
  const pag=paginasDoPainel().find(d=>d.k===subPag);
  /* A page can stop existing while you are looking at it — turn the polyrhythm
     on and the subdivision has nothing to say — and the panel went back to its
     boxes while the bar at the top still carried the name of the page that had
     gone. What is not there is not open. */
  if(!pag&&subPag)subPag=null;
  const naFrente=!pag;
  row.style.display=naFrente?'':'none';
  /* What is on the screen is said in CSS and not by writing style.display on
     every block: half a dozen builders write those the moment anything changes,
     and this was losing the race with them — the metronome's Advance Every sat
     under the boxes because buildPassRow put it back. The rule wins; the class
     says which block the rule lets through. */
  document.body.classList.add('paginas');
  [...body.children].forEach(c=>c.classList.remove('pagina-aberta'));
  if(naFrente){
    olhaPagina(false);
    buildPagRow();pintaClears();return;
  }
  /* A page is usually one block, and sometimes two that answer one question —
     the tempo and the bar are the metronome. */
  const blocos=typeof pag.blocos==='function'?pag.blocos():(pag.blocos||[pag.bloco]);
  blocos.forEach(id=>{
    const bloco=document.getElementById(id);
    if(!bloco)return;
    let el=bloco;
    while(el&&el.parentElement!==body)el=el.parentElement;
    if(el){
      el.classList.add('pagina-aberta');
      abreDobras(el);
    }
  });
  document.body.classList.add('sub');
  /* The bar above the page already says what the page is: the group inside it
     that says the same word again is one title too many. */
  escondeTituloRepetido(nomeDaPagina());
  marcaDuas();
  /* The circles are sized from the room they are in, and the room has just
     changed: on a page they are bigger than in a panel, and the class that says
     so is put on after they were last laid out. */
  layoutAllBeats();
  olhaPagina(true);
}
/* The three folds inside the metronome — the pattern, the mixer and the
   subdivision — were written when the metronome was one long panel and folding
   was how it stayed short. A page is one question now: whatever folds inside the
   page being opened is opened with it, and its own bar is taken off the screen
   by CSS. */
const DOBRAS=[
  ['pat-head','pat-body',()=>{buildPatternEditor();patInfo();}],
  ['mix-head','mix-body',null],
  ['subdiv-head','subdiv-body',null],
];
/* One title, not two. Cleared first so that a label hidden on one page is back
   on the next — the blocks are shared between panels and modes. */
function escondeTituloRepetido(nome){
  document.querySelectorAll('.titulo-repetido').forEach(e=>e.classList.remove('titulo-repetido'));
  /* A panel that is one page carries the panel's name at the top, so the label
     inside it names the same screen twice whatever it is called. */
  const so=paginaUnica(painelAberto);
  if(so){
    const defs=PAGINAS[painelAberto]||[];
    const d=defs.find(x=>x.k===so);
    if(d){try{const prop=soTexto(d.nome());if(prop)nome=[nome,prop];}catch(e){}}
  }
  const nomes=(Array.isArray(nome)?nome:[nome]).filter(Boolean).map(n=>String(n).toLowerCase());
  if(!nomes.length)return;
  /* A label that names a control rather than the group — the word beside the
     tempo's own fader — keeps it even when the page is called the same thing. */
  [...document.querySelectorAll('.pagina-aberta .section-label,.pagina-aberta .group-label')]
    .filter(e=>!e.closest('.vol-line'))
    .filter(e=>nomes.indexOf(soTexto(e.textContent).toLowerCase())>=0)
    .forEach(e=>e.classList.add('titulo-repetido'));
}
/* One question with two answers gets the full width for each of them. Counted
   rather than asked in CSS, because what decides it is how many questions the
   page holds and not how many buttons the row has. */
/* Will they stand in a column? Measured against the room the page actually has,
   at the height a stacked button is given, with the gaps counted. */
const ALTURA_PILHA=84,GAP_PILHA=8;
function cabeEmPilha(n){
  const sc=document.getElementById('scroll-area');
  const room=sc?sc.clientHeight:0;
  if(!room||!n)return false;
  return n*ALTURA_PILHA+(n-1)*GAP_PILHA<=room;
}
function marcaDuas(){
  document.querySelectorAll('.unica,.pilha').forEach(e=>{e.classList.remove('unica');e.classList.remove('pilha');});
  document.querySelectorAll('.estica').forEach(e=>e.classList.remove('estica'));
  document.body.classList.remove('estica-chain');
  const linhas=[...document.querySelectorAll('.pagina-aberta .seg,.pagina-aberta .btn-wrap')]
    .filter(r=>r.getClientRects().length&&r.children.length);
  if(linhas.length!==1){centraSeCabe();return;}
  const linha=linhas[0];
  /* And it is only the page's one question if the page holds nothing else to
     set: the tempo page has a row of two sounds on it and a number, a bar
     length and two faders besides, and counting rows alone turned those two
     sounds into the whole screen. */
  const outros=[...document.querySelectorAll('.pagina-aberta button,.pagina-aberta select,'+
      '.pagina-aberta input,.pagina-aberta .note-btn')]
    .filter(e=>e.getClientRects().length&&e.parentElement!==linha
               &&!e.classList.contains('clear-btn')&&!e.classList.contains('panel-clear')
               /* A number with a step either side of it is the page's own
                  display, not a second question on it. */
               &&!e.closest('.tuner-a4-now'));
  if(outros.length){centraSeCabe();return;}
  /* One question on the page. Its answers stand one above the other, the whole
     stack in the middle of the screen — that is what a question with three
     answers looks like — and they go into two columns only when there are too
     many of them to stand up. */
  linha.classList.add('unica');
  linha.classList.toggle('pilha',cabeEmPilha(linha.children.length));
  /* And the way up from it is opened so it can take the height: the row is
     inside a label line inside a block, and none of those was asked to grow. */
  let el=linha.parentElement;
  while(el&&!el.classList.contains('sec-body')){
    el.classList.add('estica');
    if(el.classList.contains('pagina-aberta'))break;
    el=el.parentElement;
  }
  /* And the levels above the page, which are block flow while a page is open so
     that a tall one can scroll. */
  document.body.classList.add('estica-chain');
  centraSeCabe();
}
/* A page is measured when it opens, and a page can change while it is open: a
   count-in of two bars brings out the line that says when to count again, the
   pattern brings out its grid. The measurement was made once and never again,
   so the page was laid out for the question it used to be — which is why
   leaving it and coming back put it right. Anything that changes inside an open
   page is measured again here.

   The guard is not decoration: the measuring itself moves classes about, and
   without it this would call itself for as long as the page was open. The
   pulse is left out of it — a running metronome lights a circle every beat, and
   that is not the page changing shape. */
let revendoPagina=false;
function revePagina(){
  if(revendoPagina)return;
  if(!subPag||!document.body.classList.contains('sub'))return;
  revendoPagina=true;
  requestAnimationFrame(()=>{
    try{
      escondeTituloRepetido(nomeDaPagina());
      marcaDuas();
      layoutAllBeats();
      centraSeCabe();
    }catch(e){}
    requestAnimationFrame(()=>{revendoPagina=false;});
  });
}
function doPulso(n){
  const el=n&&(n.nodeType===1?n:n.parentElement);
  return !!(el&&el.closest&&(el.closest('.beats-row')||el.closest('#pulse-wrap')));
}
const OLHA_PAGINA=typeof MutationObserver==='function'?new MutationObserver(function(recs){
  for(let i=0;i<recs.length;i++)if(!doPulso(recs[i].target))return revePagina();
}):null;
function olhaPagina(liga){
  if(!OLHA_PAGINA)return;
  OLHA_PAGINA.disconnect();
  if(!liga)return;
  const sc=document.getElementById('scroll-area');
  if(sc)OLHA_PAGINA.observe(sc,{childList:true,subtree:true,
    attributes:true,attributeFilter:['style','hidden','class','disabled']});
}
function abreDobras(el){
  DOBRAS.forEach(([h,b,depois])=>{
    const head=document.getElementById(h);
    if(head&&el&&el.contains(head)&&!foldOpen(b))setFold(h,b,true,depois);
  });
}
function buildPagRow(){
  const row=document.getElementById('pag-row');
  let defs=paginasDoPainel();
  if(!row||!defs)return;
  /* Options does not offer the screen you opened it from. The metronome's own
     page is the front of the metronome now, not one of its questions, and a
     box leading back to where you just were is a box that teaches people the
     grid is a place you can get lost in. */
  if(painelAberto==='metro-section'&&!paginaUnica('metro-section'))
    defs=defs.filter(d=>d.k!=='tempo');
  /* And a page that belongs inside another one is not offered here either. It
     is still a page and still opens — it is reached from the box that owns it. */
  defs=defs.filter(d=>!d.dentroDe);
  row.innerHTML='';
  defs.forEach(d=>{
    const b=document.createElement('button');
    b.className='panel-box';b.type='button';
    const nome=soTexto(d.nome());
    const t=document.createElement('span');t.textContent=nome;
    let diz='';try{diz=soTexto(d.diz?d.diz():'');}catch(e){}
    b.setAttribute('aria-label',diz?nome+' — '+diz:nome);
    b.appendChild(t);
    /* Untouched, the box is its name alone. Moved, it says so — the mode's
       colour, and underneath it what it was moved to. */
    let mexeu=false;try{mexeu=!!(d.mexeu&&d.mexeu());}catch(e){}
    if(mexeu){
      b.classList.add('tem');
      if(diz){const u=document.createElement('span');u.className='sub';u.textContent=diz;b.appendChild(u);}
    }
    /* Nearly every box opens the page of the question it holds. One or two hold
       a question with two answers, which is no page at all: those switch. */
    if(d.alterna){
      b.setAttribute('aria-pressed',mexeu?'true':'false');
      b.onclick=()=>d.alterna();
    }
    else b.onclick=()=>abreSub(d.k);
    row.appendChild(b);
  });
  travaCaixasSoon();
}

/* Which panel of the mode is on the screen, or nothing for the boxes. Only
   modes with enough panels to be worth choosing between have the boxes at all;
   the rest show what they always showed. */
let painelAberto=null;
const PAINEIS_POR_MODO={
  scale:['sec-scales','sec-range','sec-progress','metro-section','sec-rhythm','sec-sound'],
  arpeggio:['sec-scales','sec-range','sec-progress','metro-section','sec-rhythm','sec-sound'],
  free:['sec-freenotes','sec-freerange','sec-progress','metro-section','sec-rhythm','sec-sound'],
  /* Three, which is a choice — the notes being held, the click over them, and
     the voice they are held in. */
  drone:['drone-section','metro-section','sec-sound'],
};
function paineisDoModo(){return PAINEIS_POR_MODO[state.mode]||null;}
/* ---------- the front of a mode ----------
   The one thing the mode is for, which is what entering it hands you. The grid
   of boxes — what used to be the front door — is now Options, one level in.

   Carl, 29-12-2026, after the metronome moved: "no drone pode ficar logo,
   aparecerem logo as notas e depois as opções". The same complaint, and the
   same answer, for every mode whose first screen was a questionnaire: the
   tuner listens the moment you enter it, the keyboard is there to be played,
   and these four asked you what you wanted before handing you anything.

   The name modes have no entry on purpose. The tuner, the keyboard and Ear
   have no panel grid to begin with — nothing to be in front of. */
const FRENTE_DO_MODO={
  drone:'drone-section',
  scale:'sec-scales', arpeggio:'sec-scales',
  free:'sec-freenotes',
  metro:'metro-section',
};
function frenteDoModo(m){return FRENTE_DO_MODO[m||state.mode]||null;}
/* Standing in Options: inside a mode, on its grid of boxes with none of them
   open. Metro has no such grid — its panel is the whole mode — so there is no
   Options level to stand on there and Back from its front goes straight out.
   Asking for the grid rather than just for a front is what keeps that true: a
   mode with nowhere to go back to must never send you back. */
function nasOpcoesDoModo(){
  return !emCasa&&!pastaAberta&&!painelAberto&&!!frenteDoModo()&&!!paineisDoModo();
}
/* Standing on the front itself. The metronome's front is a page of its panel;
   every other front is the panel, with no page open. */
function naFrenteDoModo(){
  const f=frenteDoModo();
  if(!f||painelAberto!==f||pastaAberta)return false;
  return f==='metro-section'?(subPag==='tempo'):!subPag;
}
function temMenuDePaineis(){return !!paineisDoModo()&&!pastaAberta&&!emCasa;}
function abrePainel(id){
  painelAberto=id;
  // a panel opens on its boxes — unless it has only one page, which IS its boxes
  subPag=paginaUnica(id);
  /* The metronome is the exception, in every mode that has one: it opens on
     the metronome, the same as entering Metro does, because a panel named
     after an instrument should hand you the instrument. Options is the way to
     the rest, and it is on that page. */
  if(id==='metro-section'&&!subPag)subPag='tempo';
  const d=document.getElementById(id);
  if(d){d.open=true;}
  pintaCasa();
  const sc=document.getElementById('scroll-area');
  if(sc)sc.scrollTop=0;
}
function fechaPainel(){
  painelAberto=null;
  pintaCasa();
}
/* The title of a panel is the title on its own summary — one place, so a box
   and the bar above the panel it opens can never disagree. */
function nomeDoPainel(id){
  const d=document.getElementById(id);
  const t=d&&d.querySelector(':scope>summary>span[data-t],:scope>summary>span:first-child');
  return t?t.textContent.trim():id;
}
/* Which panels have been moved from how the app opens. A panel is marked when
   any of the fields it owns is: the same lists its own Clear reads, so a box
   stops being marked exactly when its clear would have nothing left to do.
   The two the metronome keeps outside those lists — the written pattern and the
   mixer — are asked for by name. */
const SOM_FRESH={drone:'strings',outro:'piano-real',volume:0.7};
const PAINEL_MEXEU={
  'sec-range':()=>painelMexido('range'),
  'sec-freerange':()=>painelMexido('freerange'),
  'sec-progress':()=>painelMexido('progress'),
  'sec-rhythm':()=>painelMexido('phrasing'),
  'metro-section':()=>['tempo','count','speed','gap','subdiv','poly','accomp'].some(painelMexido)
                      ||difG('custom','mix')(),
  'sec-scales':()=>!!(state.mode==='arpeggio'?state.chordName:state.scaleName),
  'sec-freenotes':()=>Object.keys(state.freeSelected||{}).length>0,
  'drone-section':()=>Object.keys(state.droneSelected||{}).length>0,
  'sec-sound':()=>state.timbre!==(state.mode==='drone'?SOM_FRESH.drone:SOM_FRESH.outro)
                  ||state.volume!==SOM_FRESH.volume,
};
function painelMexeu(id){
  const f=PAINEL_MEXEU[id];
  if(!f)return false;
  try{return !!f();}catch(e){return false;}
}
function resumoDoPainel(id){
  const s=SECTIONS.find(x=>x.id===id);
  if(!s)return '';
  try{return s.text();}catch(e){return '';}
}
function buildPanelRow(){
  const row=document.getElementById('panel-row');
  if(!row)return;
  const ids=paineisDoModo();
  row.innerHTML='';
  if(!ids)return;
  /* Options does not offer the screen it was opened from. The notes, the
     scale, the metronome are the front of the mode, not one of the things it
     can also do, and a box leading back to where you just were teaches people
     that this grid is somewhere you can get lost. */
  const frente=frenteDoModo();
  ids.forEach(id=>{
    if(id===frente)return;
    const d=document.getElementById(id);
    if(!d||d.dataset.foraDoModo==='1')return;
    const b=document.createElement('button');
    b.className='panel-box';
    b.type='button';
    const nome=nomeDoPainel(id);
    const t=document.createElement('span');t.textContent=nome;
    const resumo=soTexto(resumoDoPainel(id));
    b.setAttribute('aria-label',resumo?nome+' — '+resumo:nome);
    b.appendChild(t);
    /* A panel holding anything that has been moved says so from the front of the
       mode, and says what — the same line its own fold used to carry. */
    if(painelMexeu(id)){
      b.classList.add('tem');
      if(resumo){const u=document.createElement('span');u.className='sub';u.textContent=resumo;b.appendChild(u);}
    }
    b.onclick=()=>abrePainel(id);
    row.appendChild(b);
  });
  travaCaixasSoon();
}
/* Which sections are on the screen: all of them as before where a mode has no
   boxes, the chosen one alone where it has. */
function arrumaPaineis(){
  const ids=paineisDoModo();
  const row=document.getElementById('panel-row');
  const menu=!!ids&&!painelAberto&&!pastaAberta;
  if(row)row.style.display=(menu&&!emCasa)?'':'none';
  document.body.classList.toggle('caixas',!!(menu&&!emCasa&&ids));
  document.body.classList.toggle('painel',!!painelAberto&&!pastaAberta);
  /* The front of a mode is a panel, but it is also the mode's own first screen,
     and a few things belong to the mode rather than to the panel — Single and
     Study list above all. Those were hidden by "a panel is open", which used to
     mean "you have gone one level in" and no longer does. */
  document.body.classList.toggle('frente',naFrenteDoModo());
  /* Metro is the one mode with no menu of panels — the metronome is the mode —
     so this returned here without ever reaching the pages, and nothing cleared
     what the pages had left on the body. Which is why the drawer's own name
     field and buttons were hidden there, and only there. */
  if(!ids){arrumaPaginas();return;}
  ids.forEach(id=>{
    const d=document.getElementById(id);
    if(!d)return;
    d.style.display=(painelAberto===id&&!pastaAberta)?'':'none';
    if(painelAberto!==id)d.open=false;
  });
  const div=document.getElementById('metro-divider');
  if(div&&ids)div.style.display='none';
  if(menu)buildPanelRow();
  arrumaEscalas();
  arrumaPaginas();
}
function abrePasta(){
  if(emCasa)return;
  if(state.playing)togglePlay();
  pastaAberta=true;
  const sec=document.getElementById('sec-exercises');
  if(sec){sec.style.display='';sec.open=true;}
  buildExercises();
  pintaCasa();
  const sc=document.getElementById('scroll-area');
  if(sc)sc.scrollTop=0;
}
function fechaPasta(){
  pastaAberta=false;
  const sec=document.getElementById('sec-exercises');
  if(sec)sec.open=false;
  pintaCasa();
}

/* ---------- ear training ----------
   Everything it needs was already here: instruments that play any note, the
   scales and the chords, and a scheduler that places a rhythm in twelfths of a
   beat. What is new is the loop — ask, listen, answer, say what it was — and
   the loop is one loop for every kind of question, which is why a new kind is
   a generator and a list of answers and nothing else.

   The interval labels are the international short forms, m3 and P5 and TT: what
   the method books print, and what nobody has to translate. */
const EAR_KINDS=['intervals','scales','chords','rhythm'];
function earKindLabel(k){
  return {intervals:tr('ear.k.intervals','Intervals'),
          scales:tr('ear.k.scales','Scales'),
          chords:tr('ear.k.chords','Chords'),
          rhythm:tr('ear.k.rhythm','Rhythm')}[k]||k;
}
const EAR_STEPS=[1,2,3,4,5,6,7,8,9,10,11,12];
/* How far apart the two notes may be. Inside an octave an interval is heard as
   a shape the ear knows; a tenth is the same shape with the floor taken out
   from under it, and telling a third from a tenth is a different exercise
   again. One, two or three octaves of room — the interval itself is one of the
   twelve either way, an octave or two further up. */
const EAR_SPANS=[1,2,3];
/* Written out, not abbreviated: m2 and M2 are the same two letters to anyone
   who has not spent years reading them, and the answer to "what was that?" is a
   name. Each language writes an interval its own way — the number takes the
   ordinal mark of that language, and major and minor are words. */
const EAR_LABEL={1:'minor 2nd',2:'Major 2nd',3:'minor 3rd',4:'Major 3rd',
                 5:'Perfect 4th',6:'Tritone',7:'Perfect 5th',8:'minor 6th',
                 9:'Major 6th',10:'minor 7th',11:'Major 7th',12:'Octave'};
function intervalLabel(n){
  if(n<=12)return tr('int.'+n,EAR_LABEL[n]);
  /* Past the octave the name is built rather than listed: a major third and an
     octave IS a major tenth, and written that way it says what to listen for
     instead of asking for a second table of names in seven languages. */
  const oitavas=Math.floor((n-1)/12);
  const resto=n-oitavas*12;
  if(resto===12)return oitavas===1?tr('int.2oct','Two octaves'):tr('int.3oct','Three octaves');
  const base=tr('int.'+resto,EAR_LABEL[resto]);
  return oitavas===1?tr('int.plus1','{i} + octave',{i:base})
                    :tr('int.plus2','{i} + 2 octaves',{i:base});
}
/* Every interval in play: the ones chosen, and the same ones an octave or two
   further up where there is room for them. */
function earSpan(){const n=state.ear.span|0;return n>=1&&n<=3?n:1;}
function earOn(){
  const base=EAR_STEPS.filter(function(n){return state.ear.sel[n];});
  const out=base.slice();
  for(let o=1;o<earSpan();o++)base.forEach(function(n){out.push(n+12*o);});
  return out;
}
/* Everything the app knows, and not a shortlist: the families are pages and
   each of them opens its own scales to be switched on. A name lives in more
   than one family — the melodic minor is in its own and among the gregorian
   modes — so the first family that has it is the one it is asked from. */
/* One beat each, written as the fractions of it where a note begins. A rest is
   a beat with nothing in it — a figure like any other, and the one that makes a
   rhythm hard to hear. */
/* Where the notes of a beat fall, as fractions of it. Two tables, because a
   beat divides in two or in three and that is the whole difference between a
   simple metre and a compound one: in 6/8 the beat is dotted and its eighths
   are three, not two with a bracket over them. */
const EAR_FIGS_SIMPLES={'4':[0],'8':[0,0.5],'3':[0,1/3,2/3],'16':[0,0.25,0.5,0.75],
  'd':[0,0.75],'r':[]};
const EAR_FIGS_COMPOSTO={'4':[0],'8':[0,1/3,2/3],'16':[0,1/6,2/6,0.5,4/6,5/6],
  'd':[0,2/3],'r':[]};
const EAR_ORDEM_SIMPLES=['4','8','3','16','d','r'];
const EAR_ORDEM_COMPOSTO=['4','8','16','d','r'];
function earComposto(){return !!state.ear.composto;}
function earFigsTab(){return earComposto()?EAR_FIGS_COMPOSTO:EAR_FIGS_SIMPLES;}
function earFigOrdem(){return earComposto()?EAR_ORDEM_COMPOSTO:EAR_ORDEM_SIMPLES;}
/* Kept under their old names for everything that reads them by name. */
const EAR_FIGS=EAR_FIGS_SIMPLES;
const EAR_FIG_ORDER=EAR_ORDEM_SIMPLES;

let earQ=null,earAsked=0,earRight=0;
/* The words come from a language pack, and a pack is a file: it is written as
   text, never as markup, wherever it lands inside a line that has markup. */
const earTexto=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const earSorteia=a=>a[Math.floor(Math.random()*a.length)];
function earZera(){earQ=null;earAsked=0;earRight=0;}
function earKind(){return state.ear.kind;}

/* What is in play, per kind. An empty list is a question that cannot be asked,
   and the round says so rather than asking it. */
function earLigadas(tabela,escolhidas){
  const out=[],vistos={};
  Object.keys(tabela).forEach(function(g){
    Object.keys(tabela[g]).forEach(function(n){
      if(escolhidas[n]&&!vistos[n]){vistos[n]=1;out.push([g,n]);}
    });
  });
  return out;
}
function earScalesOn(){return earLigadas(SCALES,state.ear.scales);}
function earChordsOn(){return earLigadas(CHORDS,state.ear.chords);}
function earFigsOn(){return earFigOrdem().filter(f=>state.ear.figs[f]);}

/* Where a question starts from. Fixed is the note the app is set to — the
   interval against a key you know; roaming picks its own, which is harder and
   the more honest test. Either way it stays inside the sampled range. */
function earBase(alcance){
  let base=semitone(state.root,state.rootOct);
  if(state.ear.roam){
    const lo=semitone('C',2),hi=semitone('C',5);
    base=lo+Math.floor(Math.random()*(hi-lo+1));
  }
  const teto=semitone('C',6);
  while(base+(alcance||0)>teto)base-=12;
  return base;
}
function earFaltam(){
  setStatus(tr('ear.none','Choose at least one first.'));
  setTimeout(()=>setStatus(''),2200);
}
function earNova(){
  const k=earKind();
  if(k==='intervals'){
    const pool=earOn();
    if(!pool.length)return earFaltam();
    const semis=earSorteia(pool);
    let how=state.ear.how;
    /* Two kinds of mixture, because they train different things. Up or down
       keeps the two notes apart and only hides which way they go; Mixed adds
       them sounding together, which is a different ear again. */
    if(how==='mix')how=earSorteia(['up','down','harmonic']);
    else if(how==='updown')how=earSorteia(['up','down']);
    earQ={kind:k,semis:semis,base:earBase(semis),how:how};
    earQ.opcoes=earSorteiaOpcoes(earTodasAsOpcoes(),semis);
  } else if(k==='scales'){
    const pool=earScalesOn();
    if(!pool.length)return earFaltam();
    const par=earSorteia(pool);
    let dir=state.ear.scaleDir||'updown';
    if(dir==='mix')dir=earSorteia(['up','down','updown']);
    earQ={kind:k,group:par[0],name:par[1],base:earBase(12),dir:dir};
    earQ.opcoes=earSorteiaOpcoes(earTodasAsOpcoes(),par[1]);
  } else if(k==='chords'){
    const pool=earChordsOn();
    if(!pool.length)return earFaltam();
    const par=earSorteia(pool);
    let how=state.ear.chordHow;
    if(how==='mix')how=earSorteia(['up','block']);
    /* A coin toss, and only among the extensions this chord can carry. */
    let ext=null;
    if(state.ear.chordExt){
      const podem=earExtensoesDe(CHORDS[par[0]]&&CHORDS[par[0]][par[1]]);
      if(podem.length&&Math.random()<0.5)ext=earSorteia(podem);
    }
    earQ={kind:k,group:par[0],name:par[1],how:how,ext:ext,base:earBase(12)};
    earQ.opcoes=state.ear.chordExt
      ? earSorteiaOpcoesAcordes(earTodasAsOpcoes(),earChaveAcorde(par[1],ext))
      : earSorteiaOpcoes(earTodasAsOpcoes(),par[1]);
  } else if(k==='rhythm'){
    const pool=earFigsOn();
    if(pool.length<2)return earFaltam();
    const beats=earRitmo(pool);
    earQ={kind:k,beats:beats,opcoes:earOpcoesRitmo(beats,pool),base:0};
  } else return;
  earQ.answered=false;earQ.right=false;earQ.said=null;
  renderEar();
  setPlayUI(false);      // the button becomes "play it again" while you think
  earToca();
}
/* A bar of four beats, never four rests — that is not a rhythm, it is a bar
   nobody can answer. */
/* Two bars, not one. A single bar of four is a cell to copy; two are a phrase,
   and telling two phrases apart is the exercise. The compound metre has two
   dotted beats to a bar, so two bars of it are four cells where two bars of a
   simple metre are eight. */
function earCelulasPorCompasso(){return earComposto()?2:4;}
function earCompassos(){const n=state.ear.bars|0;return n===1||n===4?n:2;}
function earCelulas(){return earCelulasPorCompasso()*earCompassos();}
function earRitmo(pool){
  const n=earCelulas();
  for(let tenta=0;tenta<60;tenta++){
    const b=[];for(let i=0;i<n;i++)b.push(earSorteia(pool));
    if(b.some(function(f){return f!=='r';}))return b;
  }
  const b=[];for(let i=0;i<n;i++)b.push('4');
  return b;
}
/* The wrong answers are the right one with a single beat changed. That is what
   makes them worth offering: an option that differs everywhere is not a
   question about hearing, it is a question about reading. */
/* How far the wrong answers stand from the right one is the difficulty of the
   question, more than the figures in it: one cell changed out of eight is a
   question about hearing, three changed is a question about noticing. */
function earQuantasMudam(){
  const n=state.ear.nivel||'medio';
  return n==='facil'?3:n==='dificil'?1:2;
}
function earOpcoesRitmo(certo,pool){
  const chave=function(a){return a.join('|');};
  const vistos={};vistos[chave(certo)]=1;
  const out=[certo.slice()];
  const n=certo.length,mudam=Math.min(earQuantasMudam(),n);
  for(let tenta=0;tenta<400&&out.length<4;tenta++){
    const alt=certo.slice();
    for(let m=0;m<mudam;m++){
      const i=Math.floor(Math.random()*n);
      const outros=pool.filter(function(f){return f!==alt[i];});
      if(!outros.length)continue;
      alt[i]=earSorteia(outros);
    }
    if(chave(alt)===chave(certo))continue;
    if(!alt.some(function(f){return f!=='r';}))continue;
    if(vistos[chave(alt)])continue;
    vistos[chave(alt)]=1;out.push(alt);
  }
  for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=out[i];out[i]=out[j];out[j]=t;}
  return out;
}

/* Played with whatever instrument the mode is on — his own recordings, which is
   the point: an interval on a bowed string is not an interval on a sine. The
   rhythm is played on the click instead, because a rhythm is not about pitch. */
function earToca(){
  if(!earQ)return;
  Promise.resolve(initAudio()).then(function(){
    if(earQ.kind!=='rhythm'&&isSampled(state.timbre)&&!samplerReady(state.timbre)){
      loadSampler(state.timbre,earToca);
      return;
    }
    stopAllAudio();
    const t=audioCtx.currentTime+0.1;
    if(earQ.kind==='intervals'){
      const dur=0.9,gap=0.75,baixo=earQ.base,alto=earQ.base+earQ.semis;
      if(earQ.how==='harmonic'){scheduleTone(baixo,t,dur);scheduleTone(alto,t,dur);}
      else if(earQ.how==='down'){scheduleTone(alto,t,dur);scheduleTone(baixo,t+gap,dur);}
      else{scheduleTone(baixo,t,dur);scheduleTone(alto,t+gap,dur);}
    } else if(earQ.kind==='scales'){
      /* Up and then back down: a mode is as much its way home as its way out,
         and the sixth and the seventh are what tell two of them apart. Coming
         down only is the same scale and a different exercise — the ear has
         nothing to lean on but the intervals themselves. */
      const graus=(degreesOf(earQ.group,earQ.name)||[0]).concat([12]);
      const passo=state.ear.scaleVel||0.34;
      const dir=earQ.dir||'updown';
      let linha=graus.slice();
      if(dir==='down')linha=graus.slice().reverse();
      else if(dir==='updown')linha=graus.concat(graus.slice(0,-1).reverse());
      linha.forEach(function(d,i){scheduleTone(earQ.base+d,t+i*passo,passo*1.15);});
    } else if(earQ.kind==='chords'){
      let notas=(CHORDS[earQ.group]&&CHORDS[earQ.group][earQ.name])||[0];
      const semis=earQ.ext?earSemisDaExt(earQ.ext):null;
      if(semis!==null&&semis!==undefined)notas=notas.concat([semis]);
      if(earQ.how==='block')notas.forEach(function(d){scheduleTone(earQ.base+d,t,1.6);});
      else notas.forEach(function(d,i){scheduleTone(earQ.base+d,t+i*0.3,1.6-i*0.15);});
    } else if(earQ.kind==='rhythm'){
      earTocaRitmo(earQ.beats,t);
    }
  }).catch(function(){});
}
/* A bar of count-in first, on the same click, so the tempo is given rather than
   guessed — a rhythm heard without a pulse under it is a different question. */
/* The count-in is the metronome's click and the rhythm is a drum. They were
   both the click, which made the four beats you are counted in on and the four
   you are asked about the same sound — and the question is where one ends and
   the other begins. The hand falls on a snare; the count keeps its click.
   Where the kit has not arrived, it falls back to the click rather than to
   silence. */
/* The machine's own snare rather than the recorded one: it is made here out of
   noise and two short tones, so it needs nothing fetched, it is the same on
   every device, and it does not sound like a drummer in a room behind a
   metronome. */
function earBateRitmo(t,forte){
  if(MACHINE&&MACHINE.s){MACHINE.s(t,forte?1:0.62);return;}
  scheduleClick(t,forte?'low':'high');
}
/* The count-in says what the metre is. In a simple metre that is one bar of
   four; in a compound one it is two bars of three eighths with the first of
   each accented, which is how 6/8 is counted in and the only way the ear knows
   the beat is dotted before the first figure arrives. */
function earTocaRitmo(beats,t0){
  const spb=60/(state.ear.bpm||84);
  let inicio;
  if(earComposto()){
    const oitava=spb/3;
    for(let i=0;i<6;i++)scheduleClick(t0+i*oitava,(i%3===0)?'low':'sub');
    inicio=t0+6*oitava;
  } else {
    for(let i=0;i<4;i++)scheduleClick(t0+i*spb,i===0?'low':'sub');
    inicio=t0+4*spb;
  }
  const porCompasso=earCelulasPorCompasso();
  beats.forEach(function(f,b){
    (earFigsTab()[f]||[]).forEach(function(frac,i){
      /* The first of every bar is the strong one, not only the first of the two. */
      earBateRitmo(inicio+(b+frac)*spb,(b%porCompasso===0&&i===0));
    });
  });
}

function earCerta(){
  if(!earQ)return null;
  if(earQ.kind==='intervals')return earQ.semis;
  if(earQ.kind==='rhythm')return earQ.beats.join('|');
  if(earQ.kind==='chords')return earChaveAcorde(earQ.name,earQ.ext);
  return earQ.name;
}
function earResponde(v){
  if(!earQ||earQ.answered)return;
  earQ.answered=true;earQ.said=v;
  earQ.right=(String(v)===String(earCerta()));
  /* Counted when it is answered, not when it is asked: a question you skipped
     by changing what is in play was never a question you got wrong. */
  earAsked++;
  if(earQ.right)earRight++;
  renderEar();
  setPlayUI(false);          // the button becomes the next question
}
/* How many answers are offered. Everything in play was fine while what was in
   play was four or five things; switch every scale on — which is now one tap —
   and it was thirty buttons, which is not a question, it is a list. The right
   answer and a few others drawn from what is in play, and how few is the level:
   four to choose from is easy, eight is not. */
function earQuantasOpcoes(){
  const n=state.ear.nivel||'medio';
  return n==='facil'?4:n==='dificil'?8:6;
}
/* Drawn once when the question is asked and kept on it, so playing it again
   does not shuffle the answers under the finger. */
/* A chord's answer is the chord and whatever is sitting on top of it: with
   extensions on, "Dominant 7" and "Dominant 7 (9)" are two different answers,
   because telling them apart is the exercise. */
function earChaveAcorde(nome,ext){return ext?nome+'|'+ext:nome;}
function earNomeAcorde(chave){
  const p=String(chave).split('|');
  return p.length>1?chordLabel(p[0])+' ('+p[1]+')':chordLabel(p[0]);
}
/* Two of each, at least. One option carrying an extension while the rest do not
   answers the question on its own — and so does one without, the other way
   round. Where the pool allows it, both kinds are always on the screen. */
function earSorteiaOpcoesAcordes(todas,certa){
  const max=earQuantasOpcoes();
  const baralha=function(a){
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
      const t=a[i];a[i]=a[j];a[j]=t;}
    return a;};
  const temExt=function(o){return String(o.v).indexOf('|')>=0;};
  const certaObj=todas.find(function(o){return String(o.v)===String(certa);});
  const resto=todas.filter(function(o){return String(o.v)!==String(certa);});
  const com=baralha(resto.filter(temExt));
  const sem=baralha(resto.filter(function(o){return !temExt(o);}));
  const out=certaObj?[certaObj]:[];
  let precisaCom=2-((certaObj&&temExt(certaObj))?1:0);
  let precisaSem=2-((certaObj&&!temExt(certaObj))?1:0);
  while(precisaCom-->0&&com.length&&out.length<max)out.push(com.shift());
  while(precisaSem-->0&&sem.length&&out.length<max)out.push(sem.shift());
  const sobra=baralha(com.concat(sem));
  while(out.length<max&&sobra.length)out.push(sobra.shift());
  return baralha(out);
}
function earSorteiaOpcoes(todas,certa){
  const max=earQuantasOpcoes();
  if(todas.length<=max)return todas.slice();
  const outras=todas.filter(function(o){return String(o.v)!==String(certa);});
  for(let i=outras.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
    const t=outras[i];outras[i]=outras[j];outras[j]=t;}
  const escolhidas=outras.slice(0,max-1);
  const certaObj=todas.find(function(o){return String(o.v)===String(certa);});
  if(certaObj)escolhidas.push(certaObj);
  for(let i=escolhidas.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));
    const t=escolhidas[i];escolhidas[i]=escolhidas[j];escolhidas[j]=t;}
  return escolhidas;
}
/* What the answer buttons offer: the ones this question was given. */
function earOpcoes(){
  const k=earKind();
  if(k==='rhythm'&&earQ)return earQ.opcoes.map(function(b){return {v:b.join('|'),svg:earRitmoSVG(b)};});
  if(earQ&&earQ.opcoes)return earQ.opcoes;
  return earTodasAsOpcoes();
}
function earTodasAsOpcoes(){
  const k=earKind();
  if(k==='intervals')return earOn().map(function(n){return {v:n,label:intervalLabel(n)};});
  if(k==='scales')return earScalesOn().map(function(x){return {v:x[1],label:scaleLabel(x[1])};});
  if(k==='chords'){
    const base=earChordsOn();
    if(!state.ear.chordExt)
      return base.map(function(x){return {v:x[1],label:chordLabel(x[1])};});
    const out=[];
    base.forEach(function(x){
      out.push({v:x[1],label:chordLabel(x[1])});
      earExtensoesDe(CHORDS[x[0]]&&CHORDS[x[0]][x[1]]).forEach(function(e){
        const v=earChaveAcorde(x[1],e);
        out.push({v:v,label:earNomeAcorde(v)});
      });
    });
    return out;
  }
  return [];
}
function earNomeDaCerta(){
  if(!earQ)return '';
  if(earQ.kind==='intervals')return intervalLabel(earQ.semis);
  if(earQ.kind==='scales')return scaleLabel(earQ.name);
  if(earQ.kind==='chords')return earNomeAcorde(earChaveAcorde(earQ.name,earQ.ext));
  return '';
}
function earNomeDoDito(){
  if(!earQ||earQ.said===null)return '';
  if(earQ.kind==='intervals')return intervalLabel(earQ.said);
  if(earQ.kind==='scales')return scaleLabel(earQ.said);
  if(earQ.kind==='chords')return earNomeAcorde(earQ.said);
  return '';
}

/* ---------- a bar of rhythm, written out ----------
   Not a stave: one line, noteheads on it, and the beams that say what the
   figures are. It is the least notation that still reads as notation, and it
   draws itself from the same list of fractions the sound is made from — so what
   is written and what is heard cannot drift apart. */
function earRitmoSVG(beats){
  /* The cells are narrower now that there are eight of them, and a bar line
     stands between the two bars — without it two bars read as one long one.

     Past two bars it is written on two lines, the way it would be written on
     paper. Four bars in a row would be four bars squeezed into the width of the
     button: the notation scales with the width, so the only way to keep a
     sixteenth legible is to stop making the line longer. */
  const W=44,H=42,base=30,haste=13,g=[];
  const porCompasso=earCelulasPorCompasso();
  const porLinha=porCompasso*2;
  const linhas=[];
  for(let i=0;i<beats.length;i+=porLinha)linhas.push(beats.slice(i,i+porLinha));
  const w=W*Math.min(beats.length,porLinha);
  linhas.forEach(function(linha,li){
    const dy=li*H, y0=base+dy;
    g.push('<line x1="4" y1="'+y0+'" x2="'+(w-4)+'" y2="'+y0+'" class="ear-linha"/>');
    for(let b=porCompasso;b<linha.length;b+=porCompasso){
      const x=(b*W+4).toFixed(1);
      g.push('<line x1="'+x+'" y1="'+(y0-16)+'" x2="'+x+'" y2="'+(y0+6)+'" class="ear-linha"/>');
    }
    linha.forEach(function(f,b){
      const frac=earFigsTab()[f]||[];
      const x0=b*W+8;
      if(f==='r'){
        const x=x0+9,y=y0-13;
        g.push('<path d="M'+x+' '+y+' l6 7 -6 7 7 6" class="ear-tinta" fill="none" stroke-width="1.8"/>');
        return;
      }
      const xs=frac.map(function(fr){return x0+fr*(W-16);});
      xs.forEach(function(x){
        g.push('<ellipse cx="'+x.toFixed(1)+'" cy="'+y0+'" rx="3.4" ry="2.6" class="ear-cheia"/>');
        g.push('<line x1="'+(x+3.2).toFixed(1)+'" y1="'+y0+'" x2="'+(x+3.2).toFixed(1)+'" y2="'+(y0-haste)+'" class="ear-tinta"/>');
      });
      if(xs.length>1){
        const a=xs[0]+3.2,z=xs[xs.length-1]+3.2,topo=y0-haste;
        g.push('<rect x="'+a.toFixed(1)+'" y="'+topo+'" width="'+(z-a).toFixed(1)+'" height="2.4" class="ear-cheia"/>');
        if(f==='16')g.push('<rect x="'+a.toFixed(1)+'" y="'+(topo+4)+'" width="'+(z-a).toFixed(1)+'" height="2.4" class="ear-cheia"/>');
        if(f==='d')g.push('<rect x="'+(z-7).toFixed(1)+'" y="'+(topo+4)+'" width="7" height="2.4" class="ear-cheia"/>');
        if(f==='3')g.push('<text x="'+((a+z)/2).toFixed(1)+'" y="'+(topo-3)+'" text-anchor="middle" class="ear-tres">3</text>');
      }
    });
  });
  return '<svg viewBox="0 0 '+w+' '+(H*linhas.length)+'" class="ear-ritmo" aria-hidden="true" style="--linhas:'
    +linhas.length+'">'+g.join('')+'</svg>';
}

function renderEar(){
  const score=document.getElementById('ear-score');
  if(score)score.textContent=earAsked
    ? tr('ear.score','{r} of {n}',{r:earRight,n:earAsked}) : '';
  const say=document.getElementById('ear-say');
  if(say){
    say.className='ear-say';
    if(!earQ)say.textContent=tr('ear.ready','Start, listen, and choose what you heard.');
    else if(!earQ.answered)say.textContent=tr('ear.listen','Which one was it?');
    else if(earQ.right){
      const nome=earNomeDaCerta();
      say.className='ear-say certo';
      say.innerHTML=earTexto(tr('ear.right','Right'))+(nome?' — <span class="ear-mark">'+earTexto(nome)+'</span>':'');
    } else {
      const nome=earNomeDaCerta(),dito=earNomeDoDito();
      say.className='ear-say errado';
      say.innerHTML=nome
        ? earTexto(tr('ear.wrong','It was'))+' <span class="ear-mark">'+earTexto(nome)+
          '</span> — '+earTexto(tr('ear.yousaid','you said {s}',{s:dito}))
        : earTexto(tr('ear.wrongPlain','Not that one — the right answer is marked.'));
    }
  }
  const row=document.getElementById('ear-answers');
  if(row){
    row.innerHTML='';
    const opts=earOpcoes();
    row.classList.toggle('ritmo',earKind()==='rhythm');
    opts.forEach(function(o){
      const b=document.createElement('button');
      b.className='pick-btn';
      if(earQ&&earQ.answered){
        if(String(o.v)===String(earCerta()))b.className+=' certo';
        else if(String(o.v)===String(earQ.said))b.className+=' errado';
      }
      if(o.svg)b.innerHTML=o.svg; else b.textContent=o.label;
      b.onclick=function(){earResponde(o.v);};
      row.appendChild(b);
    });
    if(earKind()!=='rhythm')gridify(row);
  }
  refreshSectionSummaries();
}

/* ---------- what is in play, as pages of boxes ----------
   The same law as everywhere else: a front of boxes, a page behind each. The
   scales exercise offers every scale the app knows — the families are boxes,
   and each family opens its own modes to be switched on or off. It is more
   taps than a list of checkboxes and it is faster, because every one of them
   is a target you can hit without looking. */
let earPag=null;
function famNome(g){
  const d=document.querySelector('details.fam[data-fam="'+g+'"] summary span[data-t]');
  return d?d.textContent.trim():g;
}
function earScaleFams(){return Object.keys(SCALES);}
function earChordFams(){return Object.keys(CHORDS);}
function earLigadasNaFam(g){
  return Object.keys(SCALES[g]||{}).filter(function(n){return state.ear.scales[n];}).length;
}
function earLigadasNaFamAcorde(g){
  return Object.keys(CHORDS[g]||{}).filter(function(n){return state.ear.chords[n];}).length;
}
function earNivelCaixa(){
  return {k:'nivel',nome:function(){return tr('ear.level','Level');},
          diz:function(){return earNivelLabel(state.ear.nivel||'medio');}};
}
/* The voice the exercise is played in. It was the app's old fold, left standing
   above the boxes on this one screen — a bar with a chevron among a grid of
   cards, and on a phone, where the scales fill the screen with ten boxes, it
   was pushed off it altogether. It is a choice like the others, so it is a box
   like the others. A rhythm has no timbre and does not get one. */
function earCaixaSom(){
  return {k:'som',nome:function(){return tr('sec.timbre','Timbre');},
          diz:function(){return timbreLabel(state.timbre);}};
}
function earPaginas(){
  const k=earKind();
  if(k!=='rhythm'&&k)return earPaginasBase().concat([earCaixaSom()]);
  return earPaginasBase();
}
function earPaginasBase(){
  const k=earKind();
  if(k==='intervals')return [
    earNivelCaixa(),
    {k:'sel', nome:function(){return tr('ear.which','What is in play');},
     diz:function(){return tr('ear.count',{one:'{n} interval',other:'{n} intervals'},{n:earOn().length});}},
    {k:'how', nome:function(){return tr('ear.how','Played');},
     diz:function(){return earComoDiz(state.ear.how);}},
    {k:'from',nome:function(){return tr('ear.from','From');},
     diz:function(){return state.ear.roam?tr('ear.roam','Anywhere'):tr('ear.fixed','One note');}},
    {k:'span',nome:function(){return tr('ear.span','Spread');},
     diz:function(){return earSpanDiz(earSpan());}}];
  if(k==='scales')return [
    earNivelCaixa(),
    {k:'tudo',nome:function(){return tr('ear.allScales','All the scales');},
     diz:function(){return tr('ear.on',{one:'{n} on',other:'{n} on'},{n:earScalesOn().length});},
     liga:function(){return earScalesOn().length>=earQuantasEscalas();},
     faz:function(){earTodasEscalas(!(earScalesOn().length>=earQuantasEscalas()));}},
    {k:'dir', nome:function(){return tr('ear.how','Played');},
     diz:function(){return earDirDiz(state.ear.scaleDir);}},
    {k:'vel', nome:function(){return tr('ear.speed','Speed');},
     diz:function(){return earVelDiz(state.ear.scaleVel);}}]
    .concat(earScaleFams().map(function(g){
    return {k:'fam:'+g,nome:function(){return famNome(g);},
            diz:function(){const n=earLigadasNaFam(g);
              return n?tr('ear.on',{one:'{n} on',other:'{n} on'},{n:n}):tr('ear.noneShort','none chosen');}};}));
  if(k==='chords')return [
    earNivelCaixa(),
    /* A switch, like all-of-them above it: on or off is not a question that
       needs a page of its own. */
    {k:'ext',nome:function(){return tr('ear.ext','Extensions');},
     diz:function(){return state.ear.chordExt?tr('common.on','On'):tr('common.off','Off');},
     liga:function(){return !!state.ear.chordExt;},
     faz:function(){state.ear.chordExt=!state.ear.chordExt;earMexeu();}},
    {k:'tudo',nome:function(){return tr('ear.allChords','All the chords');},
     diz:function(){return tr('ear.on',{one:'{n} on',other:'{n} on'},{n:earChordsOn().length});},
     liga:function(){return earChordsOn().length>=earQuantosAcordes();},
     faz:function(){earTodosAcordes(!(earChordsOn().length>=earQuantosAcordes()));}},
    {k:'how',nome:function(){return tr('ear.how','Played');},
     diz:function(){return earComoDiz(state.ear.chordHow);}}]
    .concat(earChordFams().map(function(g){
    return {k:'fam:'+g,nome:function(){return famNome(g);},
            diz:function(){const n=earLigadasNaFamAcorde(g);
              return n?tr('ear.on',{one:'{n} on',other:'{n} on'},{n:n}):tr('ear.noneShort','none chosen');}};}));
  if(k==='rhythm')return [
    earNivelCaixa(),
    {k:'metro',nome:function(){return tr('ear.metre','Metre');},
     diz:function(){return earComposto()?tr('ear.compound','Compound'):tr('ear.simple','Simple');}},
    {k:'figs',nome:function(){return tr('ear.figures','Figures');},
     diz:function(){return earFigsOn().map(earFigLabel).join(' · ');}},
    {k:'bpm', nome:function(){return tr('tempo','Tempo');},
     diz:function(){return (state.ear.bpm||84)+' BPM';}},
    {k:'bars',nome:function(){return tr('ear.bars','Bars');},
     diz:function(){return tr('sum.bars',{one:'{n} bar',other:'{n} bars'},{n:earCompassos()});}}];
  return [];
}
function earDirDiz(v){
  return {up:tr('ear.up','Up'),down:tr('ear.down','Down'),
          updown:tr('ear.upAndDown','Up and back down'),
          mix:tr('ear.mixed','Mixed')}[v]||v;
}
function earSpanDiz(n){
  return n>=3?tr('ear.span3','Three octaves')
       :n===2?tr('ear.span2','Two octaves')
             :tr('ear.span1','Within an octave');
}
function earVelDiz(v){
  const x=v||0.34;
  return x>=0.38?tr('ear.slow','Slow'):x<=0.24?tr('ear.fast','Fast'):tr('ear.middling','Middling');
}
/* ---------- easy, medium, hard ----------
   One tap that sets the exercise's own settings, each of them still a box of
   its own underneath. What changes is what actually makes an exercise hard: how
   many things are in play, which way they go, and how fast. */
const EAR_NIVEIS=['facil','medio','dificil'];
function earNivelLabel(n){
  return {facil:tr('ear.easy','Easy'),medio:tr('ear.medium','Medium'),
          dificil:tr('ear.hard','Hard')}[n]||n;
}
function ligaSo(mapa,chaves){
  Object.keys(mapa).forEach(function(k){delete mapa[k];});
  chaves.forEach(function(k){mapa[k]=true;});
}
function earAplicaNivel(n){
  const E=state.ear,k=earKind();
  E.nivel=n;
  if(k==='intervals'){
    /* Hard is meant to be hard: every interval, either way round or sounding
       together, from anywhere, and with two octaves of room — a tenth and a
       third are the same twelve notes apart and nothing like the same sound. */
    if(n==='facil'){ligaSo(E.sel,[4,5,7,12]);E.how='up';E.roam=false;E.span=1;}
    else if(n==='medio'){ligaSo(E.sel,[1,2,3,4,5,7,12]);E.how='updown';E.roam=false;E.span=1;}
    else{ligaSo(E.sel,[1,2,3,4,5,6,7,8,9,10,11,12]);E.how='mix';E.roam=true;E.span=2;}
  } else if(k==='scales'){
    if(n==='facil'){E.scaleDir='updown';E.scaleVel=0.42;}
    else if(n==='medio'){E.scaleDir='updown';E.scaleVel=0.30;}
    else{E.scaleDir='mix';E.scaleVel=0.20;}
  } else if(k==='chords'){
    if(n==='facil'){E.chordHow='block';ligaSo(E.chords,['Major','Minor']);}
    else if(n==='medio'){E.chordHow='mix';ligaSo(E.chords,['Major','Minor','Augmented','Diminished']);}
    else{E.chordHow='up';
      const todos=[];Object.keys(CHORDS).forEach(function(g){
        Object.keys(CHORDS[g]).forEach(function(x){todos.push(x);});});
      ligaSo(E.chords,todos);}
    /* Hard is where not knowing whether there is an extension belongs. */
    E.chordExt=(n==='dificil');
  } else if(k==='rhythm'){
    const comp=earComposto();
    /* And four bars where there were two: at that speed, with every figure in
       play, holding the whole of it is as much of the exercise as hearing it. */
    if(n==='facil'){ligaSo(E.figs,['4','8','r']);E.bpm=72;E.bars=2;}
    else if(n==='medio'){ligaSo(E.figs,comp?['4','8','16','r']:['4','8','3','16','r']);E.bpm=84;E.bars=2;}
    else{ligaSo(E.figs,comp?['4','8','16','d','r']:['4','8','3','16','d','r']);E.bpm=120;E.bars=4;}
  }
  earMexeu();
}
/* Everything on, or everything off — for one family, or for all of them. Twenty
   eight modes switched on one at a time is not a choice, it is a chore. */
/* How many there are altogether, which is what "all of them" means: the box
   that turns them all on is a switch, and a switch has to know when it is on. */
function earQuantasEscalas(){
  return Object.keys(SCALES).reduce(function(n,g){return n+Object.keys(SCALES[g]).length;},0);
}
function earQuantosAcordes(){
  return Object.keys(CHORDS).reduce(function(n,g){return n+Object.keys(CHORDS[g]).length;},0);
}
function earTodasEscalas(liga){
  const m=state.ear.scales;
  Object.keys(m).forEach(function(k){delete m[k];});
  if(liga)Object.keys(SCALES).forEach(function(g){
    Object.keys(SCALES[g]).forEach(function(n){m[n]=true;});});
  earMexeu();
}
function earTodosAcordes(liga){
  const m=state.ear.chords;
  Object.keys(m).forEach(function(k){delete m[k];});
  if(liga)Object.keys(CHORDS).forEach(function(g){
    Object.keys(CHORDS[g]).forEach(function(n){m[n]=true;});});
  earMexeu();
}
function earFamToda(g,liga,acordes){
  const tabela=acordes?CHORDS:SCALES;
  const m=acordes?state.ear.chords:state.ear.scales;
  Object.keys(tabela[g]||{}).forEach(function(n){
    if(liga)m[n]=true;else delete m[n];});
  earMexeu();
}
function earComoDiz(v){
  return {up:tr('ear.up','Up'),down:tr('ear.down','Down'),updown:tr('ear.updown','Up or down'),
          harmonic:tr('ear.together','Together'),block:tr('ear.together','Together'),
          mix:tr('ear.mixed','Mixed')}[v]||v;
}
function earNomeDaPagina(){
  const d=earPaginas().find(function(x){return x.k===earPag;});
  return d?d.nome():'';
}
function earAbrePagina(k){earPag=k;buildEarOpts();renderEar();pintaCasa();}
function earFechaPagina(){earPag=null;buildEarOpts();renderEar();pintaCasa();}
/* The switches themselves, built into the one page container. Toggling starts
   the round again: answering with a button that is no longer offered would be
   answering a question that can no longer be asked. */
function earMexeu(){earQ=null;buildEarOpts();renderEar();setPlayUI(false);}
/* The tempo, chosen rather than picked from a short list: the number in full
   with a step either side of it, and the four it is most often set to under
   them. The same shape as the tuner's reference pitch, which is the same kind
   of question. */
const EAR_BPM_MIN=40,EAR_BPM_MAX=200;
function earPoeBpm(n){
  state.ear.bpm=Math.max(EAR_BPM_MIN,Math.min(EAR_BPM_MAX,Math.round(n)));
  earMexeu();
}
function earTempoLivre(host){
  const linha=document.createElement('div');linha.className='tuner-a4-now';
  const menos=document.createElement('button');menos.type='button';menos.textContent='\u2212';
  menos.setAttribute('aria-label',tr('ear.slower','Slower'));
  menos.onclick=function(){earPoeBpm((state.ear.bpm||84)-2);};
  const val=document.createElement('div');val.className='val';
  val.innerHTML='<span>'+(state.ear.bpm||84)+'</span><small>BPM</small>';
  const mais=document.createElement('button');mais.type='button';mais.textContent='+';
  mais.setAttribute('aria-label',tr('ear.faster','Faster'));
  mais.onclick=function(){earPoeBpm((state.ear.bpm||84)+2);};
  linha.appendChild(menos);linha.appendChild(val);linha.appendChild(mais);
  linha.classList.add('so-numero');
  host.appendChild(linha);
}
function earCaixasToggle(host,itens,ligado,mexe,todos){
  if(todos){
    /* All of them or none of them, above the list rather than inside it: they
       are not two more of the things being chosen. */
    const linha=document.createElement('div');
    linha.className='btn-wrap seg ear-todos';
    [[tr('ear.allOn','All'),todos.liga],[tr('ear.allOff','None'),todos.desliga]]
      .forEach(function(par){
        const b=document.createElement('button');
        b.type='button';b.textContent=par[0];b.onclick=par[1];
        linha.appendChild(b);
      });
    host.appendChild(linha);
  }
  const w=document.createElement('div');
  w.className='btn-wrap';
  itens.forEach(function(it){
    const b=document.createElement('button');
    b.className='pick-btn'+(ligado(it)?' active':'');
    b.textContent=it.label;
    b.onclick=function(){mexe(it);};
    w.appendChild(b);
  });
  host.appendChild(w);
}
function earCaixasSeg(host,itens,agora,escolhe){
  const w=document.createElement('div');
  w.className='btn-wrap';
  itens.forEach(function(par){
    const b=document.createElement('button');
    b.className='pick-btn'+(agora===par[0]?' active':'');
    b.textContent=par[1];
    b.onclick=function(){escolhe(par[0]);};
    w.appendChild(b);
  });
  host.appendChild(w);
}
/* The ear's pages are built by their own code but answer the same question, so
   they are laid out the same way: a column of answers in the middle while they
   fit, two across when they do not. */
function arrumaEscolhasDoOuvido(){
  const host=document.getElementById('ear-page');
  if(!host)return;
  /* A grid of numbers is not a list of answers: three across is how a number is
     picked, and it stays that way however much room there is. */
  const linha=host.querySelector('.btn-wrap:not(.ear-todos):not(.notas):not(.ear-acoes)');
  if(!linha)return;
  linha.classList.toggle('pilha',cabeEmPilha(linha.children.length));
}
function buildEarPage(){
  const host=document.getElementById('ear-page');
  if(!host)return;
  host.innerHTML='';
  const k=earKind();
  if(!earPag)return;
  if(earPag==='nivel'){
    earCaixasSeg(host,EAR_NIVEIS.map(function(n){return [n,earNivelLabel(n)];}),
      state.ear.nivel||'medio',function(v){earAplicaNivel(v);});
  } else if(earPag==='dir'){
    earCaixasSeg(host,[['updown',tr('ear.upAndDown','Up and back down')],
      ['up',tr('ear.up','Up')],['down',tr('ear.down','Down')],['mix',tr('ear.mixed','Mixed')]],
      state.ear.scaleDir||'updown',function(v){state.ear.scaleDir=v;earMexeu();});
  } else if(earPag==='vel'){
    earCaixasSeg(host,[[0.42,tr('ear.slow','Slow')],[0.30,tr('ear.middling','Middling')],
      [0.20,tr('ear.fast','Fast')]],state.ear.scaleVel||0.34,
      function(v){state.ear.scaleVel=v;earMexeu();});
  } else if(earPag==='sel'){
    earCaixasToggle(host,EAR_STEPS.map(function(n){return {n:n,label:intervalLabel(n)};}),
      function(it){return state.ear.sel[it.n];},
      function(it){state.ear.sel[it.n]=!state.ear.sel[it.n];earMexeu();},
      {liga:function(){ligaSo(state.ear.sel,EAR_STEPS);earMexeu();},
       desliga:function(){ligaSo(state.ear.sel,[]);earMexeu();}});
  } else if(earPag==='how'){
    if(k==='chords')earCaixasSeg(host,
      [['up',tr('ear.oneByOne','One by one')],['block',tr('ear.together','Together')],
       ['mix',tr('ear.mixed','Mixed')]],state.ear.chordHow,
      function(v){state.ear.chordHow=v;earMexeu();});
    else earCaixasSeg(host,
      [['up',tr('ear.up','Up')],['down',tr('ear.down','Down')],
       ['updown',tr('ear.updown','Up or down')],['harmonic',tr('ear.together','Together')],
       ['mix',tr('ear.mixed','Mixed')]],state.ear.how,
      function(v){state.ear.how=v;earMexeu();});
  } else if(earPag==='from'){
    earCaixasSeg(host,[[false,tr('ear.fixed','One note')],[true,tr('ear.roam','Anywhere')]],
      !!state.ear.roam,function(v){state.ear.roam=v;earMexeu();});
  } else if(earPag==='figs'){
    earCaixasToggle(host,earFigOrdem().map(function(f){return {f:f,label:earFigLabel(f)};}),
      function(it){return state.ear.figs[it.f];},
      function(it){state.ear.figs[it.f]=!state.ear.figs[it.f];earMexeu();},
      {liga:function(){ligaSo(state.ear.figs,earFigOrdem());earMexeu();},
       desliga:function(){ligaSo(state.ear.figs,[]);earMexeu();}});
  } else if(earPag==='metro'){
    earCaixasSeg(host,[[false,tr('ear.simple','Simple')],[true,tr('ear.compound','Compound')]],
      earComposto(),function(v){
        state.ear.composto=v;
        /* The figures are not the same two sets, so what was on is put back to
           what this metre can be asked in. */
        ligaSo(state.ear.figs,earComposto()?['4','8','16','r']:['4','8','3','16','r']);
        earMexeu();
      });
  } else if(earPag==='som'){
    earCaixasSeg(host,availableTimbres().map(function(t){return [t.k,timbreLabel(t.k)];}),
      state.timbre,function(v){setTimbre(v);earMexeu();});
    /* The fader belongs with the voice it carries, and it is the same one the
       rest of the app writes to — the panel's readout is written by hand here
       because the panel is not on this screen. */
    const vol=document.createElement('div');vol.className='control-row ear-vol';
    const lab=document.createElement('label');lab.textContent=tr('volume','Volume');
    const sl=document.createElement('input');sl.type='range';sl.min='0';sl.max='1';
    sl.step='0.05';poeFader(sl,String(state.volume));sl.style.flex='1';
    const out=document.createElement('span');out.textContent=Math.round(state.volume*100)+'%';
    sl.oninput=function(){updateVol(this.value);out.textContent=Math.round(this.value*100)+'%';};
    vol.appendChild(lab);vol.appendChild(sl);vol.appendChild(out);
    host.appendChild(vol);
  } else if(earPag==='span'){
    earCaixasSeg(host,EAR_SPANS.map(function(n){return [n,earSpanDiz(n)];}),earSpan(),
      function(v){state.ear.span=v;earMexeu();});
  } else if(earPag==='bars'){
    earCaixasSeg(host,[1,2,4].map(function(n){
      return [n,tr('sum.bars',{one:'{n} bar',other:'{n} bars'},{n:n})];}),earCompassos(),
      function(v){state.ear.bars=v;earMexeu();});
  } else if(earPag==='bpm'){
    earTempoLivre(host);
  } else if(earPag.indexOf('fam:')===0){
    const g=earPag.slice(4);
    if(k==='chords'){
      earCaixasToggle(host,Object.keys(CHORDS[g]||{}).map(function(n){return {n:n,label:chordLabel(n)};}),
        function(it){return state.ear.chords[it.n];},
        function(it){state.ear.chords[it.n]=!state.ear.chords[it.n];earMexeu();},
        {liga:function(){earFamToda(g,true,true);},desliga:function(){earFamToda(g,false,true);}});
    } else {
      earCaixasToggle(host,Object.keys(SCALES[g]||{}).map(function(n){return {n:n,label:scaleLabel(n)};}),
        function(it){return state.ear.scales[it.n];},
        function(it){state.ear.scales[it.n]=!state.ear.scales[it.n];earMexeu();},
        {liga:function(){earFamToda(g,true,false);},desliga:function(){earFamToda(g,false,false);}});
    }
  }
}
function buildEarOptRow(){
  const row=document.getElementById('ear-optbox-row');
  if(!row)return;
  row.innerHTML='';
  earPaginas().forEach(function(d){
    const b=document.createElement('button');
    b.className='panel-box';b.type='button';
    const nome=soTexto(d.nome());
    const t=document.createElement('span');t.textContent=nome;
    let diz='';try{diz=soTexto(d.diz?d.diz():'');}catch(e){}
    b.setAttribute('aria-label',diz?nome+' — '+diz:nome);
    b.appendChild(t);
    /* Most boxes ask a question and open a page with it. One of them is not a
       question at all — all of them or none of them is a switch, and a switch
       that opens a page to be flicked is a door in front of a light switch. */
    if(d.faz){
      const ligado=d.liga&&d.liga();
      b.classList.toggle('tem',!!ligado);
      b.setAttribute('aria-pressed',ligado?'true':'false');
      b.onclick=function(){d.faz();buildEarOpts();renderEar();pintaCasa();};
    }else{
      b.onclick=function(){earAbrePagina(d.k);};
    }
    row.appendChild(b);
  });
  travaCaixasSoon();
}
function buildEarRow(){
  const row=document.getElementById('ear-row');
  if(!row)return;
  row.innerHTML='';
  EAR_KINDS.forEach(function(k){
    const b=document.createElement('button');
    b.className='mode-btn';
    b.textContent=earKindLabel(k);
    b.onclick=function(){earEscolhe(k);};
    row.appendChild(b);
  });
}
function earEscolhe(k){
  state.ear.kind=k;
  earPag=null;
  earZera();
  buildEarOpts();renderEar();pintaCasa();setPlayUI(false);
}
function earVoltaMenu(){
  state.ear.kind=null;earPag=null;jogoOuvido=false;
  earZera();stopAllAudio();
  renderEar();pintaCasa();setPlayUI(false);
}
function buildEarOpts(){
  /* The timbre is a box among the boxes now, so the old fold stays down on this
     screen whatever the exercise is. */
  const som=document.getElementById('sec-sound');
  if(som&&state.mode==='ear')som.style.display='none';
  const row=document.getElementById('ear-optbox-row');
  const page=document.getElementById('ear-page');
  if(row)row.style.display=earPag?'none':'';
  if(page)page.style.display=earPag?'':'none';
  const opts=document.getElementById('ear-opts');
  if(opts)opts.style.display=jogoOuvido?'none':'';
  const painel=document.getElementById('ear-panel');
  // a page takes the screen, the exercise included
  if(painel)painel.style.display=(earPag&&!jogoOuvido)?'none':'';
  if(!earPag)buildEarOptRow();
  buildEarPage();
  /* Twice: now, and again once the screen has been laid out with the page on
     it. How the answers stand is decided by how much room there is, and the
     room is not known yet — pintaCasa puts the class that gives the page the
     screen on the body AFTER this runs, so the first measurement was made in
     the old layout and came back "not enough room". The answers opened in two
     tall columns and only fell into their proper line when something was
     touched, which is the app correcting itself in front of you. */
  arrumaEscolhasDoOuvido();
  requestAnimationFrame(()=>requestAnimationFrame(arrumaEscolhasDoOuvido));
}
function earFigLabel(f){
  return {'4':tr('ear.f.quarter','Quarters'),'8':tr('ear.f.eighth','Eighths'),
          '3':tr('ear.f.triplet','Triplets'),'16':tr('ear.f.sixteenth','Sixteenths'),
          'd':tr('ear.f.dotted','Dotted'),'r':tr('ear.f.rest','Rests')}[f]||f;
}
const EAR_BPMS=[60,72,84,100,120];
/* One button does the whole loop: it starts, it plays again while you are
   thinking, and it asks the next one once you have answered. */
/* ---------- the game ----------
   Setting an exercise up and playing it are two different things, and they were
   on one screen: what is in play, what it is played from, the timbre, the
   question and the answers, all at once. The first press of Start goes into the
   game — the options leave, the answers take the screen — and the arrow at the
   top comes back out of it. Nothing is lost by going in and out: it is the same
   exercise, with the score kept. */
let jogoOuvido=false;
function entraNoJogo(){
  if(jogoOuvido)return;
  jogoOuvido=true;
  earPag=null;
  buildEarOpts();pintaCasa();
}
function saiDoJogo(){
  if(!jogoOuvido)return false;
  jogoOuvido=false;
  stopAllAudio();
  buildEarOpts();renderEar();pintaCasa();setPlayUI(false);
  return true;
}
function earBotao(){
  if(!earKind())return;
  entraNoJogo();
  if(!earQ||earQ.answered)earNova();
  else earToca();
}
function buildEar(){buildEarRow();buildEarOpts();renderEar();}

/* ---------- mode switching ---------- */
function setMode(m){
  const wasPlaying=state.playing;
  if(state.playing){state.playing=false;setPlayUI(false);stopPlayback();}
  const modeChanged=state.mode!==m;
  if(modeChanged&&METRO_FRESH){metroKeep(state.mode);}
  state.mode=m;
  if(modeChanged&&METRO_FRESH){metroTake(m);redrawMetro();}
  const isDrone=m==='drone',isPitch=(m==='scale'||m==='arpeggio'),isMetro=m==='metro',
        isTuner=m==='tuner',isEar=m==='ear',isKeys=m==='keys';
  /* The keyboard is played, not set up: like the tuner it brings nothing of the
     exercise with it — no metronome, no phrasing, no progressions, nothing to
     save. What it does bring is the voice, which is the whole point of it, and
     that lives on the keyboard's own screen. */
  /* Ear training listens to nothing and counts nothing: it plays a question and
     waits. Everything the other modes need — the pulse, the range, what moves
     between passes — has nothing to say about it, so none of it is there. */
  // the tuner listens, so it must not be listening to us
  if(!isTuner)stopTuner();
  // and the button is redrawn either way: it says Start or Listen depending on
  // the mode, and stopping the microphone does not by itself tell it anything
  setPlayUI(false);
  /* Each mode is a different exercise, so it starts from the same clean screen:
     the panels you opened while working on scales are not the ones you want
     waiting for you in Metro. Within a mode they stay exactly as you leave them;
     it is only crossing between modes that closes them. Without this a panel
     opened once stayed open in every mode for the rest of the session, since
     they are the same elements shown and hidden. */
  if(modeChanged)document.querySelectorAll('details.sec,details.mfold').forEach(d=>d.open=false);
  [['drone','btn-mode-drone'],['scale','btn-mode-scale'],['arpeggio','btn-mode-arp'],
   ['free','btn-mode-free'],['keys','btn-mode-keys'],['metro','btn-mode-metro'],
   ['tuner','btn-mode-tuner'],['ear','btn-mode-ear']]
    .forEach(([k,id])=>document.getElementById(id).classList.toggle('active',m===k));
  document.getElementById('tuner-section').style.display=isTuner?'':'none';
  document.getElementById('keys-section').style.display=isKeys?'':'none';
  if(isKeys)tecladoEntra();
  // the tuner has no setup to save, and nothing saved would mean anything in it
  // the drawer is a place you go to, not a panel in the mode: pintaCasa decides
  document.getElementById('sec-exercises').style.display=
    (isTuner||isEar||isKeys||!pastaAberta)?'none':'';
  document.getElementById('drone-section').style.display=isDrone?'':'none';
  if(isDrone)setTimeout(fitNoteGrids,0);
  document.getElementById('pitch-section').style.display=isPitch?'':'none';
  document.getElementById('free-section').style.display=m==='free'?'':'none';
  document.getElementById('ear-section').style.display=isEar?'':'none';
  if(isEar)buildEar();
  if(m==='free')setTimeout(fitNoteGrids,0);
  document.getElementById('scale-lists').style.display=m==='scale'?'':'none';
  document.getElementById('sec-scales-title').textContent=m==='arpeggio'?tr('sec.chords','Chords'):tr('sec.scales','Scales');
  document.getElementById('arp-lists').style.display=m==='arpeggio'?'':'none';
  // in Metro there is nothing above the metronome to be divided from
  document.getElementById('metro-divider').style.display=(isTuner||isMetro||isDrone||isEar||isKeys)?'none':'';
  const ms=document.getElementById('metro-section');
  ms.style.display=(isTuner||isEar||isKeys)?'none':'';
  buildMetroOnRow();
  buildListModeRow();
  splitMetro(!isTuner&&!isEar&&!isKeys);
  updateSupersededControls();      // the accompaniment is Metro's alone
  /* The panels close when the mode changes; the folds inside them are panels in
     everything but name, so they close with them.

     When the mode does NOT change, they must be left exactly as they are. This
     ran every time, and setMode is the last thing a full redraw does — so undo
     shut the pattern editor in your face while it was undoing what you were
     looking at, and opening an exercise did the same. */
  if(modeChanged)['pat-body','mix-body','subdiv-body'].forEach(id=>{
    const b=document.getElementById(id);
    if(b&&!b.hidden){
      b.hidden=true;
      const h=document.getElementById(id.replace('-body','-head'));
      if(h)h.setAttribute('aria-expanded','false');
    }
  });
  // Metro plays no notes, so the note readout has nothing to read but a dash
  document.getElementById('current-note').style.display=(isMetro||isEar||isKeys)?'none':'';
  document.getElementById('current-freq').style.display=(isMetro||isEar||isKeys)?'none':'';
  // Metro is nothing but the metronome, so the metronome is not foldable there.
  // What it was before is remembered, so leaving Metro gives it back.
  if(isMetro){
    if(!ms.classList.contains('pinned')){metroWasOpen=ms.open;ms.classList.add('pinned');}
    ms.open=true;
  } else if(ms.classList.contains('pinned')){
    ms.classList.remove('pinned');ms.open=metroWasOpen;
  }
  document.getElementById('sec-rhythm').style.display=(isDrone||isMetro||isTuner||isEar||isKeys)?'none':'';
  // which instrument asks the question is exactly the point, so Timbre stays
  document.getElementById('sec-sound').style.display=(isMetro||isTuner||isKeys)?'none':'';
  /* Whether the exercise stops after one round applies wherever there is a
     round, so the panel is there for all of them — but the drone has no rounds
     and the tuner nothing to run, and Root Movement inside it is a scale's or
     an arpeggio's alone. */
  /* Practice Progressions is about what moves between passes of a line of
     notes, and Metro has no notes — the panel stood there holding one control
     that had nothing to do with its name. */
  document.getElementById('sec-progress').style.display=(isDrone||isMetro||isTuner||isEar||isKeys)?'none':'';
  /* Thirds and 1 2 3 are ways of walking a scale. A chord has three or four
     notes and no steps between them to walk, so the shapes go. */
  document.getElementById('seqpat-block').style.display=(m==='scale')?'':'none';
  if(m!=='scale'&&state.seqPattern!=='plain'){state.seqPattern='plain';renderPitchPickers();}
  placeRepeat(isMetro);
  // Each side restores the last voice you chose there: the drone starts out on
  // the strings, the sequence modes on the piano.
  state.timbre=isDrone?state.droneTimbre:(isKeys?state.keyTimbre:state.seqTimbre);
  if(!availableTimbres().some(t=>t.k===state.timbre))
    state.timbre=isDrone?DEFAULT_DRONE:(isKeys?DEFAULT_KEYS:DEFAULT_WAVE);
  buildTimbreRow();
  /* Not before the first tap: this runs once at startup too, and loading a
     voice builds the audio context to decode into. Pressing Start loads it
     anyway, and by then there has been a gesture. */
  if(!isMetro&&isSampled(state.timbre)&&!samplerReady(state.timbre)&&!samplerFor(state.timbre).loading
     &&(audioCtx||houveGesto))
    loadSampler(state.timbre);
  if(isPitch){studyIdx=0;renderPitchPickers();updatePracticeInfo();revealActiveFamily();}
  if(m==='free')buildFreeGrid();
  buildBeats();renderPolyBeats();buildSubdivRow();buildPassRow();buildCountRow();buildGapRow();buildTempoStepRow();updatePracticeInfo();
  spreadPanelsSoon();
  // the rotation belongs to the note modes; nothing refreshed it on the way out,
  // so a study list set up in Scale left it standing in the Tuner and in Metro
  updateRotationPanel();
  if(isTuner)buildTunerControls();
  if(isKeys)buildTeclado();
  // the crosses do not follow you into another mode, and neither does the
  // folder you were standing in — it belongs to the drawer you came from
  exPath=[];exMoving=null;
  if(apagaEx||apagaPat){apagaEx=false;apagaPat=false;}
  buildExercises();buildPatternList();
  /* And after every one of those decisions about what this mode has, the boxes:
     they stand in for the panels, so they are chosen last, once the panels are
     known. */
  arrumaPaineis();
  /* Last, not with the rest: half these panels are shown or hidden after
     updateSupersededControls has run, so marks painted there missed whichever
     ones had not appeared yet — Practice Progressions and Phrasing had none on
     the first step into Scale. */
  paintHelpMarks();
  setStatus('');
  refreshSequence();
}

/* ---------- drone UI ---------- */
function droneJaTem(){
  if(faltaAlgo&&state.mode==='drone'&&droneSemitones().length)setStatus('');
}
function buildDroneGrid(){
  const grid=document.getElementById('drone-grid');grid.innerHTML='';
  NOTES.forEach(n=>{
    const d=document.createElement('div');
    d.id='drone-'+n.replace('#','s');
    grid.appendChild(d);
  });
  NOTES.forEach(renderDroneNote);
  fitNoteGrids();
  updateDroneReadout();
}

function renderDroneNote(n){
  const div=document.getElementById('drone-'+n.replace('#','s'));if(!div)return;
  const sel=n in state.droneSelected;
  div.className='note-btn'+(sel?' active':'');
  // the octave stepper only exists once the note is armed, so nudging it can
  // never add a note that was not chosen
  div.innerHTML=noteInnerHTML(spelledText(DEFAULT_SPELL[NOTES.indexOf(n)]),sel,state.droneSelected[n]);
  div.querySelectorAll('.oct-btn').forEach(b=>{
    b.onpointerdown=e=>{
      e.stopPropagation();e.preventDefault();
      changeDroneOct(n,parseInt(b.dataset.oct));
    };
  });
  div.onpointerdown=e=>{
    if(e.target.closest&&e.target.closest('.oct-btn'))return;
    toggleDrone(n);
  };
}

function toggleDrone(n){
  if(n in state.droneSelected)delete state.droneSelected[n];
  else state.droneSelected[n]=DRONE_DEFAULT_OCT;
  buildDroneGrid();
  droneJaTem();
  refreshDrone();
}

function changeDroneOct(n,dir){
  if(!(n in state.droneSelected))return;
  state.droneSelected[n]=Math.max(OCT_MIN,Math.min(OCT_MAX,state.droneSelected[n]+dir));
  buildDroneGrid();
  refreshDrone();
}

function clearDrone(){
  state.droneSelected={};
  buildDroneGrid();
  refreshDrone();
}

// Re-voice a sounding drone, or stop cleanly once nothing is left selected.
function refreshDrone(){
  if(!state.playing)return;
  if(!droneSemitones().length){state.playing=false;setPlayUI(false);stopPlayback();return;}
  startContinuous();
}

function updateDroneReadout(){
  const list=droneSemitones();
  const note=document.getElementById('current-note'),freq=document.getElementById('current-freq');
  if(state.mode!=='drone'||!state.playing)return;
  note.textContent=list.map(nameOf).join(' ');
  freq.textContent=list.length===1?freqOf(list[0]).toFixed(2)+' Hz'
                  :tr('drone.sounding',{one:'{n} note sounding',other:'{n} notes sounding'},{n:list.length});
}

/* ---------- scale / arpeggio UI ---------- */
function buildPitchLists(){
  const root=document.getElementById('root-row');
  // built again whenever the language changes, so it must start from empty
  root.innerHTML='';
  ['gregorian-btns','pentatonic-btns','melodic-btns','harmonic-btns',
   'harmonicmajor-btns','symmetric-btns','triad-btns','seventh-btns'].forEach(id=>{
    const c=document.getElementById(id);if(c)c.innerHTML='';
  });
  NOTES.forEach(n=>{
    const b=document.createElement('button');
    // label is replaced by renderPitchPickers with the spelling of the key in use
    b.className='tonic-btn';b.dataset.root=n;b.textContent=spelledText(DEFAULT_SPELL[NOTES.indexOf(n)]);
    b.onclick=()=>{state.root=n;state.startDeg=0;markModesHome();renderPitchPickers();updateInfo();refreshSequence();restartIfPlaying();};
    root.appendChild(b);
  });
  const scaleGroups={gregorian:'gregorian-btns',pentatonic:'pentatonic-btns',
                     melodic:'melodic-btns',harmonic:'harmonic-btns',harmonicMajor:'harmonicmajor-btns',
                     symmetric:'symmetric-btns'};
  Object.entries(scaleGroups).forEach(([gk,cid])=>{
    const c=document.getElementById(cid);
    Object.keys(SCALES[gk]).forEach(sn=>{
      const b=document.createElement('button');
      b.className='pick-btn';b.dataset.scale=sn;b.dataset.group=gk;b.textContent=scaleLabel(sn);
      b.onclick=()=>{
        if(useListOn()){toggleListItem('scale',gk,sn);return;}
        state.scaleGroup=gk;state.scaleName=sn;state.startDeg=0;
        markModesHome();                   // a chosen scale is the start of the run
        renderPitchPickers();updateInfo();refreshSequence();restartIfPlaying();
      };
      c.appendChild(b);
    });
  });
  const chordGroups={triad:'triad-btns',seventh:'seventh-btns'};
  Object.entries(chordGroups).forEach(([gk,cid])=>{
    const c=document.getElementById(cid);
    Object.keys(CHORDS[gk]).forEach(cn=>{
      const b=document.createElement('button');
      b.className='pick-btn';b.dataset.chord=cn;b.dataset.group=gk;b.textContent=chordLabel(cn);
      b.onclick=()=>{
        if(useListOn()){toggleListItem('chord',gk,cn);return;}
        state.chordGroup=gk;state.chordName=cn;state.startDeg=0;
        renderPitchPickers();updateInfo();refreshSequence();restartIfPlaying();
      };
      c.appendChild(b);
    });
  });
}

/* ---------- practice progressions ---------- */
/* Scale and Arpeggio are one machine with two note sources, and the rotation is
   the one thing made out of both panels: pick scales in one, chords in the
   other, and "the dorian, then a minor seventh on the same root" is a single
   exercise. So the list can be shared — and while it is, it lives here rather
   than in either mode's own bundle.

   The run itself never leaves the mode you started it in: a chord in the list
   plays as an arpeggio inside Scale, at Scale's tempo, over Scale's octaves.
   That is why the list can be shared without anything else having to be. */
let listaComum=[];      // the one rotation, while they are linked
let usoComum=false;     // and whether it is switched on
function listLinked(){return state.practice.listLinked!==false;}
function activeList(){return listLinked()?listaComum:state.practice.list;}
function setActiveList(a){if(listLinked())listaComum=a;else state.practice.list=a;}
function useListOn(){
  return (state.mode==='scale'||state.mode==='arpeggio')&&
         (listLinked()?usoComum:state.practice.useList);
}
function setUseList(v){if(listLinked())usoComum=v;else state.practice.useList=v;}
/* Saving an exercise and keeping a mode both read state.practice, so the live
   list is written back into it before either happens. */
function sincronizaLista(){
  if(!listLinked())return;
  state.practice.list=clonar(listaComum);
  state.practice.useList=usoComum;
}
function setListLinked(v){
  if(listLinked()===v)return;
  if(v){
    /* Grouping is the exact inverse of splitting: it takes both halves back —
       what is in this panel and what is waiting in the other — rather than only
       what happens to be on the screen. Yours first, then the other's. */
    const modoOutro=state.mode==='arpeggio'?'scale':'arpeggio';
    const outra=(metroPerMode[modoOutro]&&metroPerMode[modoOutro].p.list)||[];
    listaComum=clonar((state.practice.list||[]).concat(outra));
    usoComum=!!state.practice.useList;
  } else {
    /* Ungrouping sends each item back to the panel it was picked in: the scales
       to Scale, the chords to Arpeggio. Nothing is lost and nothing is out of
       place — "Scales only" holding a chord would be a button lying about what
       it just did. */
    const meu=state.mode==='arpeggio'?'chord':'scale';
    const outro=meu==='chord'?'scale':'chord';
    const modoOutro=meu==='chord'?'scale':'arpeggio';
    state.practice.list=clonar(listaComum.filter(x=>(x.kind||'scale')===meu));
    state.practice.useList=usoComum;
    if(!metroPerMode[modoOutro])metroPerMode[modoOutro]=clonar(METRO_FRESH);
    metroPerMode[modoOutro].p.list=clonar(listaComum.filter(x=>(x.kind||'scale')===outro));
    metroPerMode[modoOutro].p.useList=usoComum;
  }
  studyIdx=0;
  state.practice.listLinked=v;
  if(activeList().length)applyListItem(activeList()[0]);
  buildListLinkRow();renderPitchPickers();refreshSequence();
  updateRotationPanel();refreshSectionSummaries();restartIfPlaying();
}
function buildListLinkRow(){
  const row=document.getElementById('listlink-row');
  const seg=document.getElementById('listlink-seg');
  if(!row||!seg)return;
  row.style.display=useListOn()?'':'none';
  seg.innerHTML='';
  /* The choice names what it is rather than the box it lives in: in Scale the
     list holds scales and in Arpeggio it holds chords, so unlinked it is
     literally "scales only". Panel would have been a third word for the same
     six things, and mode already belongs to the modes of a scale. */
  const so=state.mode==='arpeggio'?tr('list.onlyChords','Arpeggios only')
                                  :tr('list.onlyScales','Scales only');
  [[false,so],[true,tr('list.group','Group')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(listLinked()===v?' active':'');
    b.textContent=label;
    b.onclick=()=>setListLinked(v);
    seg.appendChild(b);
  });
}
// Scale or chord: the item's own kind while a rotation is running, and the mode
// you are in otherwise.
function playingKind(){
  if(listEnabled()&&state.listKind)return state.listKind;
  return state.mode==='arpeggio'?'chord':'scale';
}
function listEnabled(){return useListOn()&&activeList().length>0;}
/* A rotation is a sequence of exercises, and "the dorian up, then the same
   arpeggio down" is one exercise in two halves — so the direction belongs to the
   item, not only to the panel. An item that has not been asked follows the
   panel, which is what everything did before and what most rotations want. */
const ITEM_DIRS=['up','down','updown'];
const DIR_MARK={up:'\u2191',down:'\u2193',updown:'\u2195'};
function activeDirection(){
  if(modesRunOn())return modeRunDir();
  /* An item that was given a direction of its own keeps it. It is the more
     particular choice — "this one down, whatever the panel says" — and the
     alternation is what the panel says. */
  if(listEnabled()){
    const it=activeList()[studyIdx];
    if(it&&it.dir)return it.dir;
  }
  if(passesAlternate())return alternatingDir();
  return state.direction;
}

/* How many modes into the run we are. Only its parity matters — it says which
   way this one goes when the run snakes. */
let modesStep=0;
/* Where the run set off from. A run through the modes is one exercise from the
   first mode to the last, not a place in a cycle you resume: stopping in the
   middle of it and pressing Start means starting it again. Remembered whenever
   the run, the scale or the tonic is chosen. */
let modesHome=null;
/* The key an exercise sets off from, whatever moves it afterwards. The cycle of
   fourths walks the tonic through twelve keys and keeps no record of where it
   began; this is that record, kept at the same three moments as the modes' —
   you pick a tonic, you pick a scale, you choose what moves between passes. */
let keyHome=null;
function markModesHome(){
  modesHome=(state.mode==='scale'&&state.scaleName)
    ?{root:state.root,group:state.scaleGroup,name:state.scaleName}:null;
  keyHome=(state.mode==='scale'||state.mode==='arpeggio')?state.root:null;
  modesStep=0;
}
/* The cycle of fourths walks the tonic through twelve keys, and Start means
   start: stopping in E flat and pressing Start again begins in C, which is the
   rule the modes tour has always had. Stopping puts it back there and then, so
   the panel says which key the next run will be in. */
function restartKeyRun(){
  if(state.practice.rootMove!=='fourths')return;
  if(!keyHome||state.root===keyHome)return;
  state.root=keyHome;
  state.startDeg=0;
  renderPitchPickers();updateInfo();refreshSequence();updateRotationPanel();
}
/* Back to the mode the run set off from, whether or not the run is still on —
   which is the case that matters when it is being switched off. */
function voltaAoComecoDosModos(){
  modesStep=0;passTick=0;
  if(!modesHome||modesHome.group!==state.scaleGroup)return;
  if(state.root===modesHome.root&&state.scaleName===modesHome.name)return;
  state.root=modesHome.root;
  state.scaleName=modesHome.name;
  state.startDeg=0;
  renderPitchPickers();updateInfo();refreshSequence();updateRotationPanel();
}
function restartModesRun(){
  restartKeyRun();
  if(!modesRunOn())return;
  voltaAoComecoDosModos();
}
/* Up-Down and Down-Up, during a run through the modes, mean the run itself
   turns: C ionian up to the C above, and the D above that is where D dorian
   starts, coming all the way down to its own D — from which E is one step up
   and the snake turns again. Each mode is still one octave; what changes is
   that consecutive modes join a step apart instead of leaping back, and the
   whole run stays between the octave you chose and the one above it. Seven is
   odd, so the eighth mode is the ionian coming down, landing exactly where the
   first one set off. */
/* Up-Down over something that moves means the passes take turns: this one up,
   the next one down. It was the modes' rule alone; it is the rule of every
   progression, because it is the same exercise — the cycle of fourths played C
   up, F down, B flat up, and a study list ionian up, dorian down. Where nothing
   moves between passes there is nothing to alternate, so a scale on its own
   still goes up and back within the one pass, which is what up and down means
   there. */
function passesAlternate(){
  if(state.direction!=='updown'&&state.direction!=='downup')return false;
  return modesRunOn()
      || (state.practice.rootMove==='fourths'&&(state.mode==='scale'||state.mode==='arpeggio'))
      || (useListOn()&&activeList().length>1);
}
function modesSnake(){
  return modesRunOn()&&(state.direction==='updown'||state.direction==='downup');
}
/* A descending mode is the ascending one read backwards, so its tonic is
   already the note it ends on and the octave above is already where it begins:
   no shift is wanted anywhere. Every mode of the run therefore lives between
   the octave you chose and the one above it, and the run cannot walk off the
   top — which the strict "each mode starts one degree above the last note"
   rule would do, an octave every seven modes.

   Going up through the modes that works out: each one begins a step above where
   the last one ended. Coming back to the first is where it broke. The seventh
   ends on the leading note at the top, and the ionian was then taken from the
   bottom of the same window — a seventh downwards, in a run whose whole idea is
   that consecutive modes touch.

   So the run turns instead of wrapping. It goes up through the seven, and at
   the top the tonic comes back one octave higher and descends; then the same
   seven in reverse bring it home, each one now a step BELOW where the last
   ended. Fourteen passes, every join a single step of the scale, and the
   fourteenth hands back to the first the same way — the exercise closes on
   itself with no leap anywhere in it.

   The tour is written as the scale degrees the tonic visits. The 7 is what
   makes the turn work: it is degree 0 again, an octave up, which is the note a
   step above the leading note the seventh mode just ended on. */
function modesTour(){
  const n=Object.keys(SCALES[state.scaleGroup]||{}).length;
  if(!n)return[0];
  const up=Array.from({length:n},(_,i)=>i);
  /* Degree n is the tonic again, an octave on. Seven modes going the same way
     climb an octave and stop one degree short of closing it; the eighth pass is
     the first mode once more, up where the seventh left off, and that is what
     makes the octave whole. It is the same note the turn is built on when the
     run snakes — there it comes back down from it, here it ends on it. */
  /* Descending, the same eight passes are taken from the other end: the run
     starts on the tonic at the top and the tonics walk back down through the
     scale, each mode still falling its own octave. Same window, same joins
     mirrored — a seventh up between passes instead of a seventh down. */
  if(!modesSnake()){
    const whole=up.concat([n]);
    return state.direction==='down'?whole.reverse():whole;
  }
  /* Up-Down does two things at once: it turns the direction from one mode to
     the next, AND it turns the whole run round at the top to come home. The
     first is the point; the second is a separate question, so it is asked
     separately. One way climbs through the modes and stops on the tonic at the
     top; there and back carries on down through them. */
  const whole=up.concat([n]);
  if(state.practice.modesTour==='oneway')return whole;
  const back=[];for(let i=n-1;i>=1;i--)back.push(i);
  return whole.concat(back);
}
/* The run set off from a mode and a tonic, and every pass is measured from
   there rather than stepped off the one before — a chain of local steps has
   nowhere to turn round. */
function modesHomeNow(){
  return (modesHome&&modesHome.group===state.scaleGroup)
    ? modesHome : {root:state.root,group:state.scaleGroup,name:state.scaleName};
}
/* How far above the run's own starting note each pass sets off from, counted in
   semitones: the degree the tonic has reached, plus an octave for the turn.
   Everything else about the run is read off this one number. */
function modesRise(off){
  const fam=SCALES[state.scaleGroup];if(!fam)return 0;
  const n=Object.keys(fam).length;
  const degrees=fam[modesHomeNow().name];
  if(!degrees)return 0;
  return degrees[((off%n)+n)%n]+12*Math.floor(off/n);
}
function modesAt(step){
  const fam=SCALES[state.scaleGroup];if(!fam)return null;
  const names=Object.keys(fam),n=names.length;
  const home=modesHomeNow();
  const hi=names.indexOf(home.name);
  if(!fam[home.name]||hi<0)return null;
  const tour=modesTour();
  const off=tour[((step%tour.length)+tour.length)%tour.length];
  return {off,name:names[(((hi+off)%n)+n)%n],
          root:NOTES[((NOTES.indexOf(home.root)+modesRise(off))%12+12)%12]};
}
/* A tonic is stored as a pitch class and sounded in the chosen octave, which
   is fine while the run climbs within one octave and wrong the moment it does
   not. Starting on D, the seventh mode's tonic is C — a pitch class that sorts
   BELOW D, so it sounded an octave down and the run fell through the floor
   instead of stepping up to it. The lift is the difference between where the
   pass actually belongs, counted from the note the run set off on, and where
   the pitch class alone would have put it. */
function modesLiftOff(off){
  const home=modesHomeNow();
  const rise=modesRise(off);
  const pc=((NOTES.indexOf(home.root)+rise)%12+12)%12;
  return NOTES.indexOf(home.root)+rise-pc;
}
/* The turn reaches higher than every other pass. The range is judged against
   the highest the run will ever go, every time, rather than against whichever
   pass happens to be playing — otherwise arriving at the top would clamp the
   whole exercise down an octave, mid-run, which is the one place a shift would
   be unmissable. */
let modesTopReach=false;
function modesLift(){
  if(!modesRunOn())return 0;
  const m=modesAt(modesStep);
  if(!modesTopReach)return m?modesLiftOff(m.off):0;
  // the highest tonic of the tour, expressed against whichever one is loaded
  const home=modesHomeNow();
  let top=0;
  modesTour().forEach(o=>{top=Math.max(top,modesRise(o));});
  return NOTES.indexOf(home.root)+top-NOTES.indexOf(state.root);
}
/* Which way THIS pass goes. Counted on a tick that only ever goes up, so a
   rotation with an odd number of items — three scales — hands each of them both
   directions over two rounds instead of resetting to the same one every time. */
let passTick=0;
/* The way up and the way back are one exercise, not two — so while Direction is
   alternating them, the figure may not change between them. With a table of
   time running, the two rotations were turning at the same speed: the figure
   moved on every pass and so did the direction, and no figure was ever heard
   both ways. The pair is closed first, and only then does anything outside it
   move.

   Only where there is a figure list to collide with. Over a rotation alone —
   the cycle of fourths, a study list, the modes — taking one item up and the
   next one down is the documented behaviour and what a progression usually
   wants; the modes tour is built on it. */
/* And where the player asked for it. "Each both ways" says the same thing
   about the rotation itself: the item is not done until it has been heard up
   and back down, so ionian goes both ways before dorian is reached at all.
   Same hold, one level out — with a figure list running, the figures close
   their own pair first and the item's pair closes around them. */
/* The run through the modes is asked the same question as every other rotation,
   and it is the question he asked of it first: does the run take one mode up
   and the next one down, or does each mode go up and back down before the run
   moves on? Only what he answers decides it here — the table of time holds a
   figure across a pair everywhere else, and turning that on by itself would
   double a run he has not asked to have doubled. */
function alternationDoubles(){
  if(!passesAlternate())return false;
  if(modesRunOn())return !!state.bothWays;
  return (subdivListOn()&&subdivOrder().length>1)||!!state.bothWays;
}
function alternationHolds(tick){
  return alternationDoubles()&&(tick%2)===1;
}
function alternationPending(){return alternationHolds(passTick);}
function alternatingDir(){
  const first=state.direction==='updown'?'up':'down';
  return (passTick%2)?(first==='up'?'down':'up'):first;
}
/* Sounding the turn twice is a question only where there is a turn, and asking
   it under Up alone would be asking about a note that is never reached twice.
   The Free panel has its own direction and the same walk, so it asks too. */
function turnsBothWays(dir){return dir==='updown'||dir==='downup';}
/* Both of these are asked wherever a summary is refreshed, which is after
   every change anything makes — the cycle of fourths was chosen from a panel
   that rebuilt neither of them, so the question appeared only at the next full
   redraw, which for him was pressing Start. Rebuilding a row of buttons on
   every pass of a running exercise would steal a tap from under a finger, so
   each remembers what it last drew and does nothing when the answer has not
   changed. */
const rowAssinatura={};
function buildTurnRow(lineId,rowId,dirOf){
  const line=document.getElementById(lineId);
  if(!line)return;
  const show=turnsBothWays(dirOf());
  line.style.display=show?'':'none';
  if(!show)return;
  const sig=show+'|'+!!state.repeatTurn+'|'+LANG;
  if(rowAssinatura[rowId]===sig)return;
  rowAssinatura[rowId]=sig;
  const row=document.getElementById(rowId);row.innerHTML='';
  [[false,tr('turn.once','Once')],[true,tr('turn.twice','Twice')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(!!state.repeatTurn===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{state.repeatTurn=v;renderPitchPickers();buildFreeRangeRows();
      refreshSequence();restartIfPlaying();};
    row.appendChild(b);
  });
  gridify(row);
}
/* And what Up-Down means to the rotation — which is a question only when there
   IS a rotation to alternate. The run through the modes is one of them: The run
   answers a different question there (how far the run goes — up through the
   seven, or up and back down through them), and this one says what each mode
   does on its way past. */
function buildBothWaysRow(){
  const line=document.getElementById('bothways-line');
  if(!line)return;
  const show=passesAlternate();
  line.style.display=show?'':'none';
  if(!show)return;
  const sig=show+'|'+!!state.bothWays+'|'+LANG;
  if(rowAssinatura['bothways-row']===sig)return;
  rowAssinatura['bothways-row']=sig;
  const row=document.getElementById('bothways-row');row.innerHTML='';
  [[false,tr('updown.alternate','Alternate')],[true,tr('updown.each','Each both ways')]]
    .forEach(([v,label])=>{
      const b=document.createElement('button');
      b.className='pick-btn'+(!!state.bothWays===v?' active':'');
      b.textContent=label;
      /* Answering this changes how long a round is, so the round begins again —
         and where the modes are what is turning, it begins again at the first
         of them rather than wherever the run had got to. */
      b.onclick=()=>{state.bothWays=v;resetRun();restartModesRun();refreshSequence();
        updatePracticeInfo();refreshSectionSummaries();
        updateRotationPanel();renderPitchPickers();restartIfPlaying();};
      row.appendChild(b);
    });
  gridify(row);
}
function modeRunDir(){
  if(!modesSnake())return state.direction;
  return alternatingDir();
}


// The degree list changes size between scales (7) and chords (3-4), so a
// "Start On" index from one can point past the end of the other.
function clampStartDeg(){
  const d=activeDegrees();
  if(!d||state.startDeg>=d.length||state.startDeg<0)state.startDeg=0;
}

function applyListItem(item){
  if(!item)return;
  state.listKind=item.kind||(state.mode==='arpeggio'?'chord':'scale');
  if(state.listKind==='chord'){state.chordGroup=item.group;state.chordName=item.name;}
  else{state.scaleGroup=item.group;state.scaleName=item.name;}
  clampStartDeg();
}

/* A tap adds, every time. The same thing twice in a rotation is a real exercise
   — a major chord after the ionian and again after the lydian — and a toggle
   cannot say it. Taking one out is done in the rotation itself, where you can
   see which of the two you mean. */
function toggleListItem(kind,group,name){
  const list=activeList();
  list.push({kind,group,name});
  if(list.length){studyIdx=0;applyListItem(list[0]);}
  renderPitchPickers();refreshSequence();restartIfPlaying();
}

// Called at the seam between one pass and the next.
// Returns true if the rhythmic figure changed, which the scheduler uses to
// hold the next pattern back to a bar line.
/* One notch of the ramp. A "pass" is whatever comes round: the note sequence
   where there are notes, the polyrhythm cycle where the two layers realign, and
   the bar where the metronome plays alone. Without this last case the Speed Up
   box sat there in Metro doing nothing, since no sequence ever wrapped. */
/* Moving the tempo without the player touching it. Only this goes through here,
   never updateBPM, because updateBPM is what the player's own hand means — and
   what a ramp has to return to the next time it runs. */
function setBpmAuto(v){
  const next=Math.max(BPM_MIN,Math.min(BPM_MAX,Math.round(v)));
  if(next===state.bpm)return;
  state.bpm=next;
  poeFader(document.getElementById('bpm-slider'),next);
  document.getElementById('bpm-display').value=next;
  refreshSectionSummaries();
}
function tempoStepping(){
  const P=state.practice;
  return (P.tempoMode==='up'||P.tempoMode==='down')&&P.tempoStep>0;
}
function tempoStepSign(){return state.practice.tempoMode==='down'?-1:1;}
// One notch, at the seam between passes. A step measured in minutes does not
// come through here — it has a clock of its own.
/* One notch, once the exercise has been all the way round. With a study list
   of four, "so many BPM per pass" used to mean per item: four notches before
   the list had been through once, so eighty became a hundred and twenty before
   you had played each scale a single time. A pass is the whole of what is in
   rotation — the same thing the key already waits for, and the same thing
   Repeat means by one round. */
function stepTempo(){
  if(!tempoStepping()||state.practice.tempoEvery!=='pass')return;
  if(!roundJustWrapped)return;
  setBpmAuto(state.bpm+tempoStepSign()*state.practice.tempoStep);
}
/* The two that run on the clock rather than on the music. Called once a beat,
   with the beat's own scheduled time — the audio clock, not the wall clock, so
   it cannot drift away from what is being played.

   A count-in is the tempo you are about to play at, held up for you to catch.
   If it is already moving, it is counting you in to something other than what
   comes next — so the clock these run on does not start until the count does,
   and while the count is going the ramp sits at the tempo it set off from. */
function tempoOverTime(when,counting){
  const P=state.practice;
  if(counting){
    if(P.tempoMode!=='off'&&P.rampFrom!=null)setBpmAuto(P.rampFrom);
    rampT0=when;                 // the ramp begins where the count ends
    nextStepAt=0;
    return;
  }
  if(P.tempoMode==='ramp'){
    const secs=Math.max(1,P.rampMinutes*60);
    const from=P.rampFrom==null?state.bpm:P.rampFrom;
    const k=Math.max(0,Math.min(1,(when-rampT0)/secs));
    setBpmAuto(from+(P.rampTo-from)*k);
    return;
  }
  // a stepped change that runs on minutes needs its first deadline set from
  // where the music actually began, not from where the count did
  if(tempoStepping()&&P.tempoEvery!=='pass'&&!nextStepAt)nextStepAt=when+P.tempoEvery*60;
  if(tempoStepping()&&P.tempoEvery!=='pass'&&nextStepAt&&when>=nextStepAt){
    nextStepAt=when+P.tempoEvery*60;
    setBpmAuto(state.bpm+tempoStepSign()*P.tempoStep);
  }
}
// Every run of a ramp starts from the tempo you set, not from wherever the last
// run left off — otherwise the second run has nowhere to go.
/* Where a tempo change starts from. "Start at 80 and climb" is the exercise,
   so pressing Start plays the exercise — not the place you happened to stop in
   the middle of it. This used to be true of the ramp alone; steps kept whatever
   they had climbed to, which meant the same exercise was a different exercise
   the second time you ran it, and a longer one every time after that.

   The hand decides where the beginning is: moving the tempo yourself moves it,
   and choosing a tempo change takes the tempo you are on. */
function armTempoOverTime(t0){
  const P=state.practice;
  rampT0=t0;nextStepAt=0;
  if(P.tempoMode!=='off'){
    if(P.rampFrom==null)P.rampFrom=state.bpm;
    setBpmAuto(P.rampFrom);
  }
  if(tempoStepping()&&P.tempoEvery!=='pass'){
    // left at zero when a count-in is coming: the first beat of the music sets it
    nextStepAt=countTicks>0?0:t0+P.tempoEvery*60;
  }
}

/* What a pass is, in the layout now on screen. With notes, it is one round of
   the sequence. With the metronome alone there is nothing that comes round on
   its own, so the player says: every so many bars, or so many beats — or, under
   a polyrhythm, so many cycles, since bars do not apply there. This is what
   makes the figure list usable on its own, for practising four bars of eighths
   then four of triplets with nothing else playing. */
function passUnit(){
  // where notes play, a pass is one round of them and there is nothing to choose
  if(!pulseOnly())return 'pass';
  return state.poly.on?'cycle':state.practice.passUnit;
}
/* One cycle is already the polyrhythm's own pass — it is the point at which the
   two layers come back together — so there is nothing to choose there. */
function passCount(){
  if(!pulseOnly())return 1;
  /* Under a polyrhythm the thing being counted is the cycle — the point where
     the two layers come back together. It used to be fixed at one. */
  return Math.max(1,state.practice.passCount|0);
}
/* One word for what the tempo waits for. Where something is in rotation that
   is the whole rotation, so it says round — the word Repeat uses for the same
   thing; where nothing is, a pass and a round are the same and it says pass. */
function passWord(){
  return roundPasses()>1?tr('ramp.round','round'):tr('ramp.pass','pass');
}
function passLabel(){
  const u=passUnit(),n=passCount();
  if(u==='pass')return passWord();
  /* It used to read "4 bars" in every language: the unit was the key itself
     with an s put on the end. */
  if(u==='cycle')return tr('pass.cycleCount',{one:'{n} cycle',other:'{n} cycles'},{n:n});
  return u==='beat'
    ? tr('pass.beatCount',{one:'{n} beat',other:'{n} beats'},{n:n})
    : tr('pass.barCount',{one:'{n} bar',other:'{n} bars'},{n:n});
}

// One pass of the metronome on its own: the figure moves on, then the tempo.
/* How many passes make one round: one traversal of everything in rotation.
   The rhythmic figures sit inside the modes or the study list, and the key
   moves only once those have been through — so the length is the product, not
   the sum. Nothing in rotation at all still makes a round: the sequence itself,
   played once. */
function roundPasses(){
  let n=1;
  if(subdivListOn()&&subdivOrder().length>1)n*=subdivOrder().length;
  if(useListOn()&&activeList().length>1)n*=activeList().length;
  if(modesRunOn())n*=modesTour().length;
  else if(state.practice.rootMove==='fourths'&&(state.mode==='scale'||state.mode==='arpeggio'))n*=12;
  /* Whatever closes its pair before the rotation moves — each figure, or each
     item of the rotation itself — is heard twice, up and back down, so a round
     is twice as long. Without this, Once would stop halfway through it. */
  if(alternationDoubles())n*=2;
  return n;
}
/* The drone is a note to hold for as long as you need it, so a round means
   nothing there and the setting does not reach it — otherwise choosing "once"
   for a scale would silently cut the drone off eight bars in, three modes
   later, with nothing on the screen to explain it. */
function runsOnce(){
  return state.practice.repeat==='once'&&state.mode!=='drone'&&state.mode!=='metro';
}
let passesDone=0;
/* A round that has finished is not stopped on the spot: the note that ends it
   is still sounding. The transport is asked to come down at a time instead —
   nothing more is scheduled from the seam, and the tick that finds the clock
   past that time takes it down. */
let runEnding=false,runEndAt=0;
/* Back to the top of the exercise. This has to happen BEFORE the sequence is
   built, not after: whether the last pass closes on the tonic is decided while
   the notes are being worked out, and a counter left standing at the end of the
   last run made every run after the first build itself as though it were
   already finished. The first one closed, the rest did not. */
/* Whether the line has yet to come round even once since the transport started.
   Not passesDone, which goes back to nothing at the end of every round and so
   says "first pass" once a round — on a single scale, every pass. This says it
   once a run, which is what "when it begins" means. */
let runFresh=true;
function resetRun(){passesDone=0;runEnding=false;runEndAt=0;roundJustWrapped=false;passTick=0;runFresh=true;}
/* Set on the pass that completes a round, read by whatever is asked to happen
   at the top of the next one. A round that is not the last one starts counting
   again from nothing, which is what makes "each round" a thing the count-in can
   be hung on. */
let roundJustWrapped=false;
// true when the round that has just finished was the last one
function markPassDone(){
  roundJustWrapped=false;
  passesDone++;
  if(passesDone<roundPasses())return false;
  if(runsOnce()){runEnding=true;return true;}
  passesDone=0;roundJustWrapped=true;
  return false;
}
function endRunNow(){
  state.playing=false;setPlayUI(false);stopPlayback();
  resetRun();
  /* Back to the top as soon as it stops, not on the next Start. Left standing on
     the last mode, everything you touch in between sees that mode as where you
     are — and one of those things wrote down where you are as where the run
     begins. */
  restartModesRun();
  refreshSequence();
  setStatus(tr('run.done','Round finished.'));
  setTimeout(()=>setStatus(''),2000);
}

/* ---------- every mode keeps its own of everything ----------
   A mode is a way of practising, not a view onto one shared setting. A drone
   you hold against is not the tempo you take a scale at; a study list of scales
   is not a study list of chords. Sharing them meant every mode change was
   followed by putting things back — and worse: a study list built in Scale was
   still the list in Arpeggio, so Arpeggio played scales.

   So each mode keeps the lot: its tempo, bar, figure, accents, count-in and
   tempo change, and also its key, its scale or chord, its range, its direction,
   its shape, its root movement and its study list. All of them start in the
   same place, and they coexist for as long as the app is open.

   Three kinds of thing stay shared, each for its own reason. The voice, because
   it is a choice about sound and not about practice — one for the note modes
   and one of its own for the drone, whose sounds have to hold. The
   accompaniment, the kit, the mixer and the pattern, because they only exist in
   Metro. And what belongs to the person rather than the practice: the volume
   and what the notes are called. */
const METRO_MINE=['bpm','sig','subdiv','noteLen','accentsTouched','clickVol','clickSound',
  'clickFollowsFigure','alignPasses','countBars','countWhen','polyVolA','polyVolB','metroInDrone',
  'root','rootOct','rootOctWanted','scaleGroup','scaleName','chordGroup','chordName',
  'span','spanWanted','direction','startDeg','seqPattern','arpTop','repeatTurn','bothWays',
  'blueNotes','listKind',
  'freeRoot','freeSpan','freeSpanWanted','freeDirection','freeTop'];
const METRO_MINE_P=['tempoMode','tempoStep','tempoEvery','rampTo','rampMinutes','rampFrom',
  'passCount','passUnit','useSubdivList','subdivDir','followBars',
  'rootMove','repeat','modesTour','useList',
  'gapMode','gapMinutes','gapKeepOne'];
const metroPerMode={};
let METRO_FRESH=null,METRO_FRESH_G=null,TUNER_FRESH=null;
/* What only Metro has: the accompaniment, the kit, the mixer and the pattern.
   They are not per mode, because they exist in one — but clearing that mode has
   to clear them too, or All clear would leave a drum pattern playing under a
   metronome it had just put back to nothing. */
const SO_DO_METRO=['groove','sigBeforeGroove','kit','density','balladHat'];
/* And what only the Tuner has. Nothing else in that mode is the metronome's, so
   without these Clear this mode had nothing to clear there and did nothing at
   all — where what it is good for is exactly the two you want back in a hurry:
   equal temperament and A=440. */
const SO_DO_TUNER=['tunerA4','tunerTemp','tunerKey'];
const clonar=x=>JSON.parse(JSON.stringify(x));
function metroSnapshot(){
  sincronizaLista();
  const o={p:{}};
  METRO_MINE.forEach(k=>o[k]=state[k]);
  METRO_MINE_P.forEach(k=>o.p[k]=state.practice[k]);
  o.accents=(state.accents||[]).slice();
  o.p.subdivList=(state.practice.subdivList||[]).slice();
  o.p.list=clonar(state.practice.list||[]);
  o.poly=clonar(state.poly);
  o.seqCustom=(state.seqCustom||[]).slice();
  o.droneSelected=clonar(state.droneSelected||{});
  o.freeSelected=clonar(state.freeSelected||{});
  return o;
}
function metroRestore(o){
  if(!o)return;
  METRO_MINE.forEach(k=>{if(k in o)state[k]=o[k];});
  METRO_MINE_P.forEach(k=>{if(k in o.p)state.practice[k]=o.p[k];});
  state.accents=(o.accents||[]).slice();
  state.practice.subdivList=(o.p.subdivList||[]).slice();
  state.practice.list=clonar(o.p.list||[]);
  state.poly=clonar(o.poly);
  state.seqCustom=(o.seqCustom||[]).slice();
  state.droneSelected=clonar(o.droneSelected||{});
  state.freeSelected=clonar(o.freeSelected||{});
  /* Where the rotation had got to belongs to the run, not to the mode: coming
     back to a mode starts it again rather than resuming something that was
     stopped when you left. */
  studyIdx=0;subdivIdx=0;patBar=0;
}
function metroKeep(mode){metroPerMode[mode]=metroSnapshot();}
/* ---------- All clear, one mode at a time ----------
   Back to the way this mode opens, and nothing beyond it: the other modes are
   left exactly as they were, and so is what belongs to you rather than to the
   practice — the voice, the volume, what the notes are called, and every
   exercise and pattern you have saved.

   It asks first. It undoes more than any other button here, and there is no
   undo behind it; the second tap within four seconds is the one that does it,
   and it says so in between. */
let resetArmado=0;
function resetLabel(){
  const b=document.getElementById('mode-reset');
  if(!b)return;
  const armado=resetArmado&&Date.now()<resetArmado;
  b.textContent=armado?tr('reset.sure','✕ Tap again to clear this mode')
                      :tr('reset.all','✕ Clear this mode');
  b.classList.toggle('armed',!!armado);
  b.style.display=(armado||modoMexido())?'':'none';
}
/* Whether this mode still stands where the app opened it. The whole bundle is
   compared rather than a list of fields, because Clear this mode puts the whole
   bundle back — and what only Metro and the Tuner have lives outside it. */
function modoMexido(){
  if(!METRO_FRESH)return false;
  try{
    const agora=metroSnapshot(),fresco=clonar(METRO_FRESH);
    /* Accents nobody has tapped are not a change: Metro accents its first beat
       by itself, and the fresh bundle was taken in a mode that does not — which
       had Clear this mode offering itself the moment Metro was opened. */
    if(!state.accentsTouched){delete agora.accents;delete fresco.accents;}
    if(!igual(agora,fresco))return true;
    if(state.mode==='metro'&&METRO_FRESH_G){
      if(SO_DO_METRO.some(k=>!igual(state[k],METRO_FRESH_G[k])))return true;
      if(!igual(state.mix,METRO_FRESH_G.mix))return true;
      if(!igual(state.custom,METRO_FRESH_G.custom))return true;
    }
    if(state.mode==='tuner'&&TUNER_FRESH&&
       SO_DO_TUNER.some(k=>!igual(state[k],TUNER_FRESH[k])))return true;
    /* The shared study list is not in the bundle while the two panels are
       grouped, and clearing the mode empties it — so it has to count. */
    if(listLinked()&&(state.mode==='scale'||state.mode==='arpeggio')&&
       (listaComum.length||usoComum))return true;
  }catch(e){return true;}
  return false;
}
/* The clears that empty something rather than put a panel back: they appear
   when there is something in them to empty. Same rule as the panel clears, and
   the same reason — a screen full of buttons that would do nothing reads as a
   screen full of work waiting to be undone. */
function pintaClears(){
  const mostra=(id,cond)=>{
    const b=document.getElementById(id);
    if(b)b.style.display=(cond||b.classList.contains('armed'))?'':'none';
  };
  const acentosMexidos=(state.accents||[]).some((a,i)=>a!==defaultAccent(i));
  /* Both layers begin on the accent by design — the cross-rhythm only reads if
     you can hear where each cycle starts — so measuring them against plain made
     Clear accents appear before anything had been touched. Measured against how
     they open, as the bar's own accents are. */
  const polyPadrao=i=>(i===0?'low':'high');
  const polyMexidos=(state.poly.accA||[]).some((a,i)=>a!==polyPadrao(i))||
                    (state.poly.accB||[]).some((a,i)=>a!==polyPadrao(i));
  const mixMexido=MIX_VOICES.some(([k])=>Math.abs((state.mix[k]||1)-1)>0.01);
  mostra('drone-clear',Object.keys(state.droneSelected||{}).length>0);
  mostra('pitch-clear',!!(state.scaleName||state.chordName)||activeList().length>0);
  mostra('free-clear',Object.keys(state.freeSelected||{}).length>0);
  mostra('seqcustom-clear',(state.seqCustom||[]).length>0);
  /* Under a written style the accents are the pattern's, so the row is locked
     and its clear would promise something it cannot do. */
  mostra('accents-clear',acentosMexidos&&!(!state.poly.on&&grooveOn()));
  mostra('polyacc-clear',polyMexidos);
  mostra('mix-reset',mixMexido);
  mostra('pat-clear',patHits().length>0);
  panelLabels();
  resetLabel();
}
function resetMode(){
  if(!(resetArmado&&Date.now()<resetArmado)){
    resetArmado=Date.now()+4000;
    resetLabel();
    setTimeout(()=>{if(resetArmado&&Date.now()>=resetArmado){resetArmado=0;resetLabel();}},4100);
    return;
  }
  resetArmado=0;
  if(state.playing){state.playing=false;setPlayUI(false);stopPlayback();}
  metroRestore(clonar(METRO_FRESH));
  /* While the two panels share one rotation it does not live in the bundle that
     was just put back — and clearing a mode has to clear what you can see. Only
     from a panel that has a list: emptying it from Metro would be a surprise. */
  if(listLinked()&&(state.mode==='scale'||state.mode==='arpeggio')){listaComum=[];usoComum=false;}
  // and what only this mode has, where this mode is the one that has it
  if(state.mode==='metro'&&METRO_FRESH_G){
    SO_DO_METRO.forEach(k=>state[k]=METRO_FRESH_G[k]);
    state.mix=clonar(METRO_FRESH_G.mix);
    state.custom=clonar(METRO_FRESH_G.custom);
  }
  if(state.mode==='tuner'&&TUNER_FRESH){
    SO_DO_TUNER.forEach(k=>state[k]=TUNER_FRESH[k]);
    buildTunerControls();     // its two wheels are not part of the metronome's redraw
  }
  metroKeep(state.mode);
  resetRun();restartModesRun();
  redrawMetro();
  buildGrooveRow();buildKitRow();buildDensityRow();buildHatRow();buildMixer();
  buildPatternEditor();updateSupersededControls();
  refreshSequence();refreshSectionSummaries();
  resetLabel();
  setStatus(tr('reset.done','Cleared.'));
  setTimeout(()=>setStatus(''),1600);
}
function metroTake(mode){
  if(!metroPerMode[mode])metroPerMode[mode]=JSON.parse(JSON.stringify(METRO_FRESH));
  metroRestore(metroPerMode[mode]);
}

/* ---------- one panel at a time ----------
   Clear this mode puts a whole mode back, which is the right size of hammer
   once in a while and far too big for "I have moved the dropout about for ten
   minutes and want it out of the way". A panel you can shape is a panel you
   can get lost in, so each of them can be put back on its own, and nothing
   outside it moves.

   Each entry names the fields its panel owns and takes them from the snapshot
   the app started with — the same one Clear this mode uses, so a panel cleared
   here and a mode cleared there agree about what "how it opens" means. A panel
   that grows a control grows its list here; a field in no list is in no clear,
   which is the same bargain EX_KEYS makes for saved exercises. */
/* Each panel is a list of the fields it owns: which part of the state comes
   back when it is cleared, and — the same list read the other way — whether
   anything in it has been touched at all. One list, two questions, so a clear
   cannot put back a field its button never offered to. */
const PANEL_FIELDS={
  range:{s:['span','spanWanted','rootOct','rootOctWanted','startDeg','direction',
            'arpTop','repeatTurn','bothWays']},
  freerange:{s:['freeSpan','freeSpanWanted','freeDirection','freeTop','repeatTurn']},
  progress:{s:['seqPattern'],arr:['seqCustom'],p:['rootMove','repeat','modesTour']},
  phrasing:{s:['alignPasses']},
  tempo:{s:['bpm','clickVol']},
  som:{s:['clickSound']},
  count:{s:['countBars','countWhen']},
  speed:{p:['tempoMode','tempoStep','tempoEvery','rampTo','rampMinutes','rampFrom']},
  gap:{p:['gapMode','gapMinutes','gapKeepOne']},
  subdiv:{s:['subdiv','clickFollowsFigure'],p:['useSubdivList','subdivDir'],arrP:['subdivList']},
  poly:{s:['polyVolA','polyVolB'],obj:['poly'],p:['followBars']},
  /* Metro's own, which live in the other fresh bundle: the accompaniment
     exists in one mode, so clearing that mode has to clear it too. */
  accomp:{g:['kit','density','balladHat','groove']},
};
const igual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/* Has anything in this panel been moved from where the app opens it? */
function painelMexido(id){
  const F=PANEL_FIELDS[id],fresh=METRO_FRESH;
  if(!F||!fresh)return false;
  if(F.s&&F.s.some(k=>!igual(state[k],fresh[k])))return true;
  if(F.p&&F.p.some(k=>!igual(state.practice[k],fresh.p[k])))return true;
  if(F.arr&&F.arr.some(k=>!igual(state[k]||[],fresh[k]||[])))return true;
  if(F.arrP&&F.arrP.some(k=>!igual(state.practice[k]||[],fresh.p[k]||[])))return true;
  if(F.obj&&F.obj.some(k=>!igual(state[k],fresh[k])))return true;
  if(F.g&&METRO_FRESH_G&&F.g.some(k=>!igual(state[k],METRO_FRESH_G[k])))return true;
  return false;
}
function limpaCampos(id){
  const F=PANEL_FIELDS[id],fresh=METRO_FRESH;
  if(!F||!fresh)return;
  if(F.s)F.s.forEach(k=>state[k]=fresh[k]);
  if(F.p)F.p.forEach(k=>state.practice[k]=fresh.p[k]);
  if(F.arr)F.arr.forEach(k=>state[k]=(fresh[k]||[]).slice());
  if(F.arrP)F.arrP.forEach(k=>state.practice[k]=(fresh.p[k]||[]).slice());
  if(F.obj)F.obj.forEach(k=>state[k]=clonar(fresh[k]));
  /* The accompaniment goes back through setGroove rather than by assignment:
     a written style holds the bar at four and hands it back on the way out,
     and only that function knows what it was before. */
  if(F.g&&METRO_FRESH_G){
    F.g.filter(k=>k!=='groove').forEach(k=>state[k]=METRO_FRESH_G[k]);
    if(F.g.indexOf('groove')>=0)setGroove(METRO_FRESH_G.groove);
  }
  if(id==='subdiv')subdivIdx=0;
}
/* Which panel is waiting for its second tap, and when that offer runs out. One
   at a time: arming a second button disarms the first, because two buttons
   both saying "tap again" is a question about which one. */
let panelArmado='',panelAte=0,panelRelogio=0;
function panelLabel(b){
  const id=b.dataset.panel;
  const armado=id===panelArmado&&Date.now()<panelAte;
  b.textContent=armado?tr('clear.sure','\u2715 Tap again'):tr('clear','\u2715 Clear');
  b.classList.toggle('armed',armado);
  /* A clear for something nobody has touched is a button that does nothing,
     and eleven of them are what makes a screen look busy before any work has
     been done on it. It appears when there is something to undo. */
  b.style.display=(armado||painelMexido(id))?'':'none';
}
function panelLabels(){document.querySelectorAll('.panel-clear').forEach(panelLabel);}
function limpaPainel(id){
  if(!PANEL_FIELDS[id])return;
  if(panelArmado!==id||Date.now()>=panelAte){
    panelArmado=id;panelAte=Date.now()+4000;
    panelLabels();
    clearTimeout(panelRelogio);
    panelRelogio=setTimeout(()=>{panelArmado='';panelLabels();},4100);
    return;
  }
  panelArmado='';clearTimeout(panelRelogio);
  limpaCampos(id);
  metroKeep(state.mode);
  /* The same tail Clear this mode runs. A panel clear touches fewer fields, not
     fewer screens: the summary on a closed fold, the rotation preview and the
     sequence itself all read from what has just changed. */
  resetRun();
  redrawMetro();
  buildGrooveRow();buildKitRow();buildDensityRow();buildHatRow();
  buildPatternEditor();updateSupersededControls();
  buildFreeRangeRows();
  refreshSequence();refreshSectionSummaries();
  if(state.playing)restartIfPlaying();
  panelLabels();
  setStatus(tr('reset.done','Cleared.'));
  setTimeout(()=>setStatus(''),1200);
}
/* Everything the metronome draws, drawn again — the whole of it changes at once
   when the mode does, so there is no point being clever about which parts. */
function redrawMetro(){
  // the pitch side of it, which the metronome's own redraw knew nothing about
  buildPitchLists();buildDroneGrid();buildFreeGrid();buildBlueRow();
  buildRootMoveRow();buildRepeatRow();buildListModeRow();
  renderPitchPickers();updateInfo();updateRotationPanel();updateDroneReadout();
  const d=document.getElementById('bpm-display');if(d)d.value=state.bpm;
  poeFader(document.getElementById('bpm-slider'),state.bpm);
  poeFader(document.getElementById('click-vol'),state.clickVol);
  /* The volume is nobody's but the slider's — nothing else writes it, so it
     cannot drift. It is put back with the others anyway: a fader that has to be
     trusted to be the only writer is one bug away from lying. */
  poeFader(document.getElementById('vol-slider'),state.volume);
  const vo=document.getElementById('vol-out');if(vo)vo.textContent=Math.round(state.volume*100)+'%';
  const cvo=document.getElementById('click-vol-out');
  if(cvo)cvo.textContent=Math.round(state.clickVol*100)+'%';
  renderSigFields();buildBeats();buildPolyBeats();renderPolyBeats();
  buildClickSoundRow();pintaPolySwitch();
  buildSubdivRow();buildClickModeRow();buildAlignRow();
  buildSpeedControls();buildCountRow();buildGapRow();buildPassRow();buildMetroOnRow();
  panelLabels();
  updateSupersededControls();
}

function metroPass(){
  if(markPassDone())return;
  if(subdivListOn()&&subdivOrder().length>1){
    subdivIdx=(subdivIdx+1)%subdivOrder().length;
    buildSubdivRow();
  }
  stepTempo();
}

function advancePass(){
  /* Where the phrase has just arrived, and the tonic nearest it — taken before
     anything moves, because by the end of this the key may be a fourth away. */
  /* And nothing to land where the line has already finished at home: sounding
     the note it just ended on, and only then counting, is a stutter and not an
     ending. Eight of the twelve ways a free line can be set up end on the tonic
     by themselves — every one of them would have said it twice. */
  const ultimaDoPasso=sequence.length?sequence[sequence.length-1]:null;
  const casa=ultimaDoPasso===null?null:tonicNear(ultimaDoPasso);
  const landing=(casa===null||casa===ultimaDoPasso)?null:casa;
  /* Being here at all means the line has come round, so it is no longer at its
     beginning: from now on the note it turns on at the bottom sounds twice. */
  const eraFresco=runFresh;
  runFresh=false;
  // The innermost loop is the drift itself: while the phrase is still walking
  // round against the pulse, nothing else may move — otherwise the figure
  // changes before the displacement has had time to resolve.
  roundsInFigure++;
  const needed=state.alignPasses?1:alignmentRounds();
  if(roundsInFigure<needed){
    /* This path deliberately replays the notes it already has — but the first
       time round they were built without the turn at the head, and the second
       time round is where it belongs. Rebuilt once, on that transition only.
       The next time round being the last one also asks for a rebuild, to build
       it with its ending. */
    if((state.repeatTurn&&eraFresco)||
       (runsOnce()&&roundsInFigure===needed-1&&!seqCloses))refreshSequence();
    return false;
  }
  roundsInFigure=0;
  passTick++;                    // one pass done, whichever way it went
  if(markPassDone())return false;

  // Then the outer loops: modes, then the figure, then the key.
  let wrapped=true,figureChanged=false;
  /* The same figure, the other way round, before anything else moves. Holding
     the rotations is all this does — the pass still has to be built, and an
     earlier version returned here instead, which skipped the line being made
     again: the direction changed and the notes did not, so a figure was heard
     ascending twice. */
  const segura=alternationPending();
  // Innermost of the outer loops is the rhythmic figure: one mode is taken
  // through the whole table of time before the next mode starts, and the key
  // only moves once every mode has been through every figure.
  if(!segura&&subdivListOn()&&subdivOrder().length>1){
    subdivIdx=(subdivIdx+1)%subdivOrder().length;
    wrapped=(subdivIdx===0);
    figureChanged=true;
    buildSubdivRow();
  }
  const list=activeList();
  let itemChange=false,keyChange=false;
  if(!segura&&wrapped&&useListOn()&&list.length>1){
    studyIdx=(studyIdx+1)%list.length;
    applyListItem(list[studyIdx]);
    wrapped=(studyIdx===0);
    itemChange=true;                       // a different mode or chord
  }
  if(!segura&&wrapped&&state.practice.rootMove==='fourths'&&(state.mode==='scale'||state.mode==='arpeggio')){
    state.root=NOTES[(NOTES.indexOf(state.root)+5)%12];   // up a perfect fourth
    keyChange=true;                        // a different key
  }
  /* The modes of one scale, each from its own note. The tonic moves up by the
     scale's own second degree and the next mode comes with it — D is a tone
     above C in ionian, E a semitone above D in dorian — so the key never
     changes and the seven of them come back to where they began. Counted as a
     change of mode rather than of key, because that is what it is. */
  if(!segura&&wrapped&&modesRunOn()){
    const next=modesAt(modesStep+1);
    if(next){
      modesStep=(modesStep+1)%modesTour().length;
      state.root=next.root;
      state.scaleName=next.name;
      state.startDeg=0;
      itemChange=true;
    }
  }
  /* A new key or a new mode is where you need a moment to find the first note,
     so the count-in can be asked for there — not between rounds of the same
     thing, which would break the very drift the app is built around. Which of
     the two is a choice: a new key always needs finding, a dorian handing over
     to a minor seventh in the same key often does not. */
  /* Armed, not started. When the rhythmic figure changes the scheduler re-anchors
     the pulse a moment later — beatIdx back to zero — and a count worked out
     against the old position would then be wrong by however far into the bar the
     phrase had got. So the count is set up after that, from where the pulse
     actually is. */
  const want=state.countWhen;
  if((want==='change'&&(itemChange||keyChange))||(want==='key'&&keyChange)
     ||(want==='round'&&roundJustWrapped)){
    pendingCount=true;pendingLanding=landing;
  }
  stepTempo();
  refreshSequence();
  if(state.mode==='scale'||state.mode==='arpeggio'){renderPitchPickers();revealActiveFamily();}
  updateRotationPanel();
  return figureChanged;
}

/* Works out what the next pass will be, mirroring the nesting in advancePass
   above: the drift cycle has to finish before anything moves, then the figure,
   then the mode, and the key only once those have come round.
   Kept next to advancePass deliberately - if one changes the other must. */
function rotationPreview(){
  const list=activeList();
  const figs=subdivListOn()?subdivOrder():null;
  const needed=state.alignPasses?1:alignmentRounds();
  const roundsLeft=Math.max(0,needed-roundsInFigure);
  let sIdx=studyIdx,dIdx=subdivIdx,root=state.root,moved=false,nextName=null;
  /* The pair holds everything: while the figure is still to be heard the other
     way round, the next pass is this one mirrored and nothing rotates. It is
     the parity AFTER the pass now running that decides it — asking about the
     parity now says the opposite, and the line read "next: eighths" when the
     next pass was the same figure coming back down. */
  const segura=alternationHolds(passTick+1);
  if(roundsLeft<=1&&!segura){        // this pass finishes the drift, so things move
    let wrapped=true;moved=true;
    if(figs&&figs.length>1){dIdx=(dIdx+1)%figs.length;wrapped=(dIdx===0);}
    if(wrapped&&useListOn()&&list.length>1){sIdx=(sIdx+1)%list.length;wrapped=(sIdx===0);}
    if(wrapped&&state.practice.rootMove==='fourths')root=NOTES[(NOTES.indexOf(root)+5)%12];
    // mirroring advancePass: the tonic steps to the next degree and the mode
    // steps with it, so the reading says "D Dorian" before it is playing
    if(wrapped&&modesRunOn()){
      const next=modesAt(modesStep+1);
      if(next){root=next.root;nextName=next.name;}
    }
  }
  const figName=v=>({1:tr('fig.quarters','quarters'),2:tr('fig.eighths','eighths'),
    '2s':tr('fig.swing','swing'),3:tr('fig.triplets','triplets'),4:tr('fig.sixteenths','sixteenths')})[v]||'';
  const describe=(item,fig,rt,name)=>{
    const bits=[];
    bits.push(bareName(NOTES.indexOf(rt))+' '+(item?itemLabel(item)
      :(state.mode==='scale'?scaleLabel(name||state.scaleName):chordLabel(state.chordName))||'—'));
    if(figs||state.subdiv!==1)bits.push(figName(fig));
    return bits.filter(Boolean).join(' · ');
  };
  return {
    now:describe(list[studyIdx],figs?figs[subdivIdx%figs.length]:state.subdiv,state.root),
    next:describe(list[sIdx],figs?figs[dIdx%figs.length]:state.subdiv,root,nextName),
    roundsLeft, needed, moved,
    items:list, currentIdx:studyIdx, nextIdx:sIdx
  };
}

// Emptying the rotation in one go. Removing a dozen items by tapping each one
// off, inside boxes that have to be opened first, is not a reasonable ask.
function clearStudyList(){
  const list=activeList();
  if(!list.length)return;
  list.length=0;
  studyIdx=0;
  if(state.playing){state.playing=false;setPlayUI(false);stopPlayback();}
  renderPitchPickers();refreshSequence();
}

let rotHold=null;   // the item picked up, waiting to be put somewhere
function updateRotationPanelSoon(){setTimeout(updateRotationPanel,0);}

function updateRotationPanel(){
  const panel=document.getElementById('rotation-panel');if(!panel)return;
  const isPitch=state.mode==='scale'||state.mode==='arpeggio';
  const progressing=isPitch&&(listEnabled()||subdivListOn()||state.practice.rootMove==='fourths');
  panel.style.display=progressing?'':'none';
  /* The boxes above it have just been given less room, or more. */
  if(typeof travaCaixasSoon==='function')travaCaixasSoon();
  if(!progressing)return;
  const p=rotationPreview();
  const rc=document.getElementById('rot-clear');
  rc.textContent=tr('rot.clearList','✕ Clear list');
  rc.style.display=(useListOn()&&p.items.length)?'':'none';
  const chips=document.getElementById('rot-chips');chips.innerHTML='';
  const editable=useListOn()&&activeList().length>0;
  if(!editable)rotHold=null;
  if(rotHold!=null&&rotHold>=activeList().length)rotHold=null;
  p.items.forEach((it,i)=>{
    if(!it)return;                 // nothing is drawn for something that is not there
    const d=document.createElement(editable?'button':'span');
    d.className='rot-chip'+(i===p.currentIdx?' now':(i===p.nextIdx&&p.moved?' next':''));
    d.textContent=(i+1)+'. '+itemLabel(it);
    if(editable){
      /* Two things on one chip: the cross takes it out, the chip itself picks it
         up. Picked up, the next chip you tap is where it goes — two taps and no
         dragging, which is the only kind of reordering a finger can do reliably
         on a phone. */
      d.classList.add('drop');
      if(i===rotHold)d.classList.add('held');
      d.innerHTML='';
      d.append(document.createTextNode((i+1)+'. '+itemLabel(it)));
      /* Its own direction, cycled by tapping it — the same shape of control as
         the cross beside it, so there is no gesture to discover. Blank while it
         follows the panel: a mark on every chip saying what the panel already
         says would be noise on eight of them to be useful on one. */
      const dirBtn=document.createElement('span');
      dirBtn.className='chip-dir'+(it.dir?' set':'');
      dirBtn.textContent=it.dir?DIR_MARK[it.dir]:'\u00b7';
      dirBtn.setAttribute('role','button');
      dirBtn.title=tr('rot.dir','Up, down, or up and back — this one only');
      dirBtn.setAttribute('aria-label',tr('rot.dirName','Direction of {name}',{name:itemLabel(it)}));
      dirBtn.onclick=e=>{
        e.stopPropagation();
        const list=activeList();
        if(i>=list.length)return;
        const at=it.dir?ITEM_DIRS.indexOf(it.dir)+1:0;
        list[i].dir=at>=ITEM_DIRS.length?null:ITEM_DIRS[at];
        updateRotationPanel();refreshSequence();restartIfPlaying();
      };
      d.appendChild(dirBtn);
      const x=document.createElement('span');x.className='chip-x';x.textContent='✕';
      x.title=tr('rot.remove','Remove from the rotation');
      x.setAttribute('role','button');
      x.setAttribute('aria-label',tr('rot.removeName','Remove {name}',{name:itemLabel(it)}));
      x.onclick=e=>{
        e.stopPropagation();
        const list=activeList();
        if(i>=list.length)return;
        const cur=list[studyIdx];
        list.splice(i,1);
        rotHold=null;
        if(!list.length){state.listKind=null;studyIdx=0;}
        else{
          const at=list.indexOf(cur);
          studyIdx=at>=0?at:0;
          applyListItem(list[studyIdx]);
        }
        renderPitchPickers();refreshSequence();refreshSectionSummaries();
        updateRotationPanel();restartIfPlaying();
      };
      d.appendChild(x);
      d.setAttribute('aria-label',rotHold==null?tr('rot.move','Move {name}',{name:itemLabel(it)}):tr('rot.place','Put it here: {name}',{name:itemLabel(it)}));
      d.onclick=()=>{
        const list=activeList();
        if(rotHold==null){rotHold=i;updateRotationPanel();return;}
        if(rotHold===i){rotHold=null;updateRotationPanel();return;}
        /* The same guard the cross and the direction mark carry: a chip that is
           no longer in the list — the list emptied or shortened since it was
           drawn — has nothing to move, and moving from an index past the end
           put a hole in the rotation that the next redraw walked into. */
        if(rotHold>=list.length||i>=list.length){rotHold=null;updateRotationPanel();return;}
        const cur=list[studyIdx];
        const [moved]=list.splice(rotHold,1);
        list.splice(i,0,moved);
        rotHold=null;
        const at=list.indexOf(cur);
        studyIdx=at>=0?at:0;
        refreshSectionSummaries();updateRotationPanel();
      };
    }
    chips.appendChild(d);
  });
  const hint=document.getElementById('rot-hint');
  if(hint){
    hint.style.display=editable?'':'none';
    hint.textContent=rotHold==null
      ? tr('rot.hintPick','tap one to move it, or its \u2715 to take it out')
      : tr('rot.hintPlace','tap where it should go, or the same one to leave it');
  }
  const playing=state.playing;
  document.getElementById('rot-now').innerHTML=
    (playing?tr('rot.now','Now:'):tr('rot.startsOn','Starts on:'))+' <b>'+p.now+'</b>'+
    (p.needed>1?'  · '+tr('rot.roundOf','round {n} of {total}',
        {n:Math.min(p.needed,roundsInFigure+1),total:p.needed}):'');
  document.getElementById('rot-next').textContent=
    p.moved?tr('rot.next','Next: {what}',{what:p.next})
           :tr('rot.nextSame',{one:'Next: same, {n} more round before it moves on',
                               other:'Next: same, {n} more rounds before it moves on'},
               {n:p.roundsLeft-1});
}

/* Not in Metro. It went there because the machinery allowed it — a round in
   Metro is the pass you set, so Once could mean "eight bars and stop" — and
   that is building from what the code happens to know rather than from anything
   a player wants. A metronome that falls silent on its own in the middle of
   practice is a hazard, not a feature: in the note modes Once has an end to
   arrive at, and here there is nothing to finish. */
function placeRepeat(inMetro){
  const b=document.getElementById('repeat-block');
  if(!b)return;
  const home=document.getElementById('progress-body');
  const info=document.getElementById('practice-info');
  if(b.parentNode!==home||b.nextElementSibling!==info)home.insertBefore(b,info);
  b.style.display=inMetro?'none':'';
}

function buildRepeatRow(){
  const row=document.getElementById('repeat-row');if(!row)return;
  row.innerHTML='';
  REPEATS.forEach(m=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(m.k===state.practice.repeat?' active':'');
    b.textContent=lab('repeat',m.k,m.label);
    b.title=m.k==='once'
      ? tr('repeat.onceHint','Stops when everything in rotation has been through once')
      : tr('repeat.loopHint','Comes round again until you stop it');
    b.onclick=()=>{
      state.practice.repeat=m.k;
      buildRepeatRow();updatePracticeInfo();refreshSectionSummaries();
      /* Not restartIfPlaying: this says what happens at the END of the round,
         and taking the run back to the top to tell it that would undo the round
         you are in the middle of. It is read at the seam, so it applies from
         the next one. */
      passesDone=Math.min(passesDone,roundPasses());
    };
    row.appendChild(b);
  });
  gridify(row);
}

/* The degrees of whatever scale is loaded, in the order they were tapped. The
   count follows the scale — five on a pentatonic, twelve on the chromatic —
   because a button numbered 7 on a five-note scale names nothing. If a shape
   written for a longer scale is still held, its degrees are shown anyway rather
   than becoming unreachable: you can always take back what you wrote. */
function buildSeqCustom(){
  const box=document.getElementById('seqcustom-box');
  if(!box)return;
  const on=state.seqPattern==='custom';
  box.style.display=on?'':'none';
  if(!on)return;
  if(!Array.isArray(state.seqCustom))state.seqCustom=[];
  const list=state.seqCustom;
  const degs=activeDegrees();
  const n=Math.max((degs&&degs.length)||7,list.length?Math.max.apply(null,list)+1:0);
  const row=document.getElementById('seqcustom-row');row.innerHTML='';
  for(let i=0;i<n;i++){
    const b=document.createElement('button');
    const at=[];list.forEach((v,j)=>{if(v===i)at.push(j);});
    b.className='pick-btn'+(at.length?' active numbered':'');
    if(at.length)b.innerHTML='<span class="idx">'+at.map(j=>j+1).join(',')+'</span>'+(i+1);
    else b.textContent=String(i+1);
    b.onclick=()=>{
      if(list.length<16)list.push(i);
      renderPitchPickers();refreshSequence();restartIfPlaying();
    };
    /* Taking one out without clearing the lot. There is no room for a cross on
       a button this small, so a long press drops the last place it holds. */
    b.oncontextmenu=e=>{
      e.preventDefault();
      const k=list.lastIndexOf(i);
      if(k>=0){list.splice(k,1);renderPitchPickers();refreshSequence();restartIfPlaying();}
    };
    row.appendChild(b);
  }
  gridify(row);
  const cl=document.getElementById('seqcustom-clear');
  if(cl)cl.onclick=()=>{state.seqCustom=[];renderPitchPickers();refreshSequence();restartIfPlaying();};
}

function buildModesTourRow(){
  const block=document.getElementById('modestour-block');
  if(!block)return;
  /* Only where the question exists. Going one direction the run already ends at
     the top, so there is nothing to ask. */
  const ask=modesRunOn()&&modesSnake();
  block.style.display=ask?'':'none';
  if(!ask)return;
  const row=document.getElementById('modestour-row');row.innerHTML='';
  [['oneway',tr('modes.oneWay','One way')],['back',tr('modes.thereBack','There and back')]]
    .forEach(([v,label])=>{
      const b=document.createElement('button');
      b.className='pick-btn'+((state.practice.modesTour==='oneway'?'oneway':'back')===v?' active':'');
      b.textContent=label;
      b.title=v==='oneway'
        ? tr('modes.oneWayHint','Climbs through the modes and stops on the tonic at the top')
        : tr('modes.thereBackHint','Climbs through them and comes back down through them');
      b.onclick=()=>{
        state.practice.modesTour=v;
        /* How far the run goes is not a choice of scale, so it does not move
           where the run begins — only back to the beginning of it. */
        buildModesTourRow();resetRun();restartModesRun();
        updatePracticeInfo();refreshSectionSummaries();refreshSequence();restartIfPlaying();
      };
      row.appendChild(b);
    });
  gridify(row);
}

function buildRootMoveRow(){
  const row=document.getElementById('rootmove-row');row.innerHTML='';
  /* In Arpeggio it is not merely unavailable, it is inapplicable: the modes are
     the seven rotations of a seven-note scale, and a chord has three or four
     notes. A button that can never light in a whole mode is weight, so it goes
     — and if it was the choice when you got here, the choice goes with it,
     or the panel would go on reading "through the modes" with nothing on
     screen to undo it. */
  if(state.mode==='arpeggio'&&state.practice.rootMove==='modes'){
    state.practice.rootMove='stay';updatePracticeInfo();refreshSectionSummaries();
  }
  ROOT_MOVES.filter(m=>!(m.k==='modes'&&state.mode==='arpeggio')).forEach(m=>{
    /* In Scale it stays, greyed where this scale cannot do it: there it IS
       available, with another choice, and a control that vanishes as you browse
       the families both moves the row about and hides that the app has it. */
    const off=(m.k==='modes')&&!modesRunPossible();
    const b=document.createElement('button');
    b.className='pick-btn'+(m.k===state.practice.rootMove?' active':'')+(off?' disabled':'');
    b.textContent=lab('rootmove',m.k,m.label);
    if(off)b.title=patternOn()
      ? tr('modes.hasPattern','A shape already walks every degree — the modes would play the same notes seven times')
      : tr('modes.needs','Pick one seven-note scale — the modes are its own rotations');
    else b.onclick=()=>{
      /* Ending a run through the modes puts the scale back where the run set
         off from — before this becomes the new home. Switched off half way
         through, and while it was still playing, the mode it happened to be on
         was being written down as home: the exercise stayed on the seventh
         mode, and every run after that began there instead of at the scale he
         had chosen. */
      voltaAoComecoDosModos();
      state.practice.rootMove=m.k;
      /* Each mode runs one octave from its own note: that is the exercise, and
         over two octaves the next mode would start where the ear has lost the
         thread. */
      // a run always sets off the way Direction says, not half way through the
      // snake it was in when it was last switched off
      markModesHome();
      if(m.k==='modes'){state.span=1;state.spanWanted=1;renderPitchPickers();refreshSequence();}
      buildRootMoveRow();buildModesTourRow();updatePracticeInfo();refreshSectionSummaries();restartIfPlaying();
    };
    row.appendChild(b);
  });
  gridify(row);
  updatePracticeInfo();
}

function buildListModeRow(){
  const row=document.getElementById('listmode-row');
  if(!row)return;
  row.style.display=(state.mode==='scale'||state.mode==='arpeggio')?'':'none';
  row.innerHTML='';
  [[false,tr('list.single','Single')],[true,tr('list.study','Study list')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    // it sits with the modes now, so it is shaped like them
    b.className='mode-btn'+(useListOn()===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{
      setUseList(v);
      if(v){const l=activeList();if(l.length){studyIdx=0;applyListItem(l[0]);}}
      renderPitchPickers();refreshSequence();restartIfPlaying();
    };
    row.appendChild(b);
  });
  buildListLinkRow();
}

function buildSubdivModeRow(){
  const row=document.getElementById('subdivmode-row');row.innerHTML='';
  [[false,tr('list.single','Single')],[true,tr('subdiv.sequence','Sequence')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.practice.useSubdivList===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{state.practice.useSubdivList=v;subdivIdx=0;buildSubdivRow();updatePracticeInfo();};
    row.appendChild(b);
  });
}

// what the closed fold says: the figure in force, or how many are in the table
function subdivSummary(){
  const el=document.getElementById('subdiv-sum');
  if(!el)return;
  /* The same words the rest of the app uses for these, rather than a second
     copy written here — a table of English next to keys that already exist is
     how a panel ends up in one language while everything around it is in
     another. */
  el.textContent='· '+figureBit();
}

/* One beat of notation, drawn. A figure is something a player reads, not a word
   to look up: the buttons said "♩ Quarter" and "♬ 16ths", which is the figure
   and then the same thing again in words — in seven languages, at a size that
   pushed two of them onto a second line. The name stays where a name is worth
   having: on the button's own label, which is what a screen reader says, and in
   the lines of text that read a setting back. */
const FIG_POS={'1':[0],'2':[0,1/2],'2s':[0,2/3],'3':[0,1/3,2/3],'4':[0,0.25,0.5,0.75]};
function subdivSVG(k){
  const key=String(k);
  const pos=FIG_POS[key]||[0];
  const x0=6,beat=18,base=22,topo=9;
  const xs=pos.map(f=>x0+f*beat);
  const w=+(xs[xs.length-1]+10).toFixed(1);
  const g=[];
  xs.forEach(x=>{
    g.push('<ellipse cx="'+x.toFixed(1)+'" cy="'+base+'" rx="3.6" ry="2.8" class="fig-cheia"/>');
    g.push('<line x1="'+(x+3.4).toFixed(1)+'" y1="'+base+'" x2="'+(x+3.4).toFixed(1)+'" y2="'+topo+'" class="fig-tinta"/>');
  });
  if(xs.length>1){
    const a=xs[0]+3.4,z=xs[xs.length-1]+3.4;
    g.push('<rect x="'+a.toFixed(1)+'" y="'+topo+'" width="'+(z-a).toFixed(1)+'" height="2.6" class="fig-cheia"/>');
    // sixteenths carry the second beam; the swung pair and the triplet carry a 3
    if(key==='4')g.push('<rect x="'+a.toFixed(1)+'" y="'+(topo+4.6)+'" width="'+(z-a).toFixed(1)+'" height="2.6" class="fig-cheia"/>');
    if(key==='3'||key==='2s')
      g.push('<text x="'+((a+z)/2).toFixed(1)+'" y="'+(topo-2.5)+'" text-anchor="middle" class="fig-tres">3</text>');
  }
  return '<svg viewBox="0 0 '+w+' 30" class="fig-desenho" aria-hidden="true">'+g.join('')+'</svg>';
}
function buildSubdivRow(){
  wireFold('subdiv-head','subdiv-body');
  subdivSummary();
  const row=document.getElementById('subdiv-row');row.innerHTML='';
  const list=state.practice.subdivList;
  SUBDIVS.forEach(sd=>{
    const b=document.createElement('button');
    b.innerHTML=subdivSVG(sd.k);
    b.setAttribute('aria-label',soTexto(subdivLabel(sd.k)));
    if(state.practice.useSubdivList){
      const i=list.indexOf(sd.k);
      const sounding=i>=0&&sd.k===currentSubdiv()&&state.playing;
      b.className='pick-btn'+(i>=0?(sounding?' now':' active'):'');
      if(i>=0){b.classList.add('numbered');b.innerHTML='<span class="idx">'+(i+1)+'</span>'+subdivSVG(sd.k);}
      b.onclick=()=>{
        const at=list.indexOf(sd.k);
        if(at>=0)list.splice(at,1);else list.push(sd.k);
        subdivIdx=0;buildSubdivRow();updatePracticeInfo();
      };
    } else {
      b.className='pick-btn'+(sd.k===state.subdiv?' active':'');
      b.onclick=()=>{state.subdiv=sd.k;buildSubdivRow();updateAlignInfo();refreshSectionSummaries();};
    }
    row.appendChild(b);
  });
  buildSubdivModeRow();
  buildSubdivDirRow();
  buildPassRow();
  // Silencing the off-beats would leave the figure buttons doing nothing when
  // the metronome plays alone — or over a drone, which holds its note whatever
  // the figure does — so that choice goes; how long a pass lasts takes its
  // place, since without notes nothing else says when to move on.
  const cb=document.getElementById('clickmode-block');
  if(cb)cb.style.display=pulseOnly()?'none':'';
}

/* ---------- tap tempo ---------- */
let tapTimes=[],tapResetTimer=null;

/* The hand setting the tempo, from the tap or from the typed field. The slider
   has always moved the tempo change's starting point with it, and these two did
   not: the number moved, and Start put it straight back to wherever the slider
   had last been. Which reads as the app refusing a tempo — and only while a
   tempo change is switched on, which is exactly when you are most likely to be
   setting one. All three say the same thing now, so all three do. */
function setBpm(v){
  state.bpm=Math.max(BPM_MIN,Math.min(BPM_MAX,Math.round(v)));
  poeFader(document.getElementById('bpm-slider'),state.bpm);
  document.getElementById('bpm-display').value=state.bpm;
  state.practice.rampFrom=state.bpm;
  buildSpeedControls();
  refreshSectionSummaries();
}

function tapTempo(){
  const now=performance.now();
  // a pause longer than two seconds means a new count-in, not a slow tempo
  if(tapTimes.length&&now-tapTimes[tapTimes.length-1]>2000)tapTimes=[];
  tapTimes.push(now);
  if(tapTimes.length>8)tapTimes.shift();
  const btn=document.getElementById('tap-btn');
  if(tapTimes.length>=2){
    // average across the whole window rather than the last gap, so one uneven
    // tap does not throw the tempo
    const avg=(tapTimes[tapTimes.length-1]-tapTimes[0])/(tapTimes.length-1);
    const bpm=60000/avg;
    if(bpm>=BPM_MIN&&bpm<=BPM_MAX){setBpm(bpm);btn.textContent=tr('tap.at','Tap tempo · {n}',{n:state.bpm});}
    else btn.textContent=tr('tap.outOfRange','Tap tempo · out of range');
  } else btn.textContent=tr('tap.keepTapping','Tap tempo · keep tapping');
  btn.classList.add('tapping');
  clearTimeout(tapResetTimer);
  tapResetTimer=setTimeout(()=>{
    btn.classList.remove('tapping');btn.textContent=tr('tap.tempo','Tap tempo');tapTimes=[];
  },2200);
}

/* Still read from a saved exercise, which may carry any of the three the row
   used to offer; what is played is decided by subdivDirNow. */
const SUBDIV_DIRS=DIRECTIONS.filter(d=>d.k!=='downup');
/* One switch, not a row of directions: it turns the return leg on and off. */
function buildSubdivDirRow(){
  const row=document.getElementById('subdivdir-row');row.innerHTML='';
  if(!state.practice.useSubdivList)return;          // only meaningful for a sequence
  const ligado=subdivDirNow()==='updown';
  const b=document.createElement('button');
  b.className='pick-btn'+(ligado?' active':'');
  b.textContent=lab('subdivdir','updown','Up-Down');
  b.setAttribute('aria-pressed',String(ligado));
  b.onclick=()=>{
    state.practice.subdivDir=ligado?'up':'updown';
    subdivIdx=0;buildSubdivRow();updatePracticeInfo();
  };
  row.appendChild(b);
}

/* Choosing it plays it, once, at the accent's pitch. A click is half a second
   of decision and nobody should have to start the metronome to hear which one
   they picked. */
function buildClickSoundRow(){
  const row=document.getElementById('clicksound-row');
  if(!row)return;
  row.innerHTML='';
  [['wood',tr('click.wood','Wood')],['digital',tr('click.digital','Digital')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(clickVoice()===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{
      state.clickSound=v;buildClickSoundRow();refreshSectionSummaries();
      // after the resume, not before it: a click scheduled on a suspended
      // context is a click nobody hears
      if(!state.playing)initAudio().then(()=>scheduleClick(audioCtx.currentTime+0.02,'low'));
    };
    row.appendChild(b);
  });
  gridify(row);
}

function buildClickModeRow(){
  const row=document.getElementById('clickmode-row');row.innerHTML='';
  [[true,tr('click.followFigure','Follow figure')],[false,tr('click.beatsOnly','Beats only')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.clickFollowsFigure===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{state.clickFollowsFigure=v;buildClickModeRow();refreshSectionSummaries();};
    row.appendChild(b);
  });
}

function buildAlignRow(){
  const row=document.getElementById('align-row');row.innerHTML='';
  [[false,tr('align.drift','Let it drift')],[true,tr('align.restartEach','Restart each round')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.alignPasses===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{state.alignPasses=v;buildAlignRow();};
    row.appendChild(b);
  });
  updateAlignInfo();
}

function updateAlignInfo(){
  const el=document.getElementById('align-info');if(!el)return;
  if(!sequence.length||state.mode==='drone'){el.textContent='';return;}
  if(state.alignPasses){
    el.textContent=tr('align.restart','Every round restarts on beat 1.');return;
  }
  const n=alignmentRounds(),sub=currentSubdiv();
  const group={1:tr('group.beat','beat'),2:tr('group.eighthPair','eighth pair'),
    '2s':tr('group.swungPair','swung pair'),3:tr('group.triplet','triplet'),
    4:tr('group.sixteenthGroup','sixteenth group')}[sub]||'';
  el.textContent=n===1
    ? tr('align.lands','{notes} notes · lands on the head of every {group}',
        {notes:sequence.length,group:group})
    : tr('align.rounds','{notes} notes · {n} rounds before note 1 falls on the head of a {group} again (offsets {list})',
        {notes:sequence.length,n:n,group:group,list:alignmentOffsets().join(', ')});
}

/* Off, up in steps, down in steps, or a ramp. The amount is typed, because any
   whole number of BPM is a legitimate step and a row of buttons would both crowd
   the panel and still miss whatever the player wanted. How often is picked: one
   list holding the pass and every number of minutes up to thirty, so it is one
   tap and there is no second control to reconcile with it. */
const RAMP_MAX_MIN=30;
function buildSpeedControls(){
  const row=document.getElementById('speedmode-row');
  if(!row)return;
  const P=state.practice;
  row.innerHTML='';
  [['off',tr('common.off','Off')],['up',tr('dir.up','Up')],['down',tr('dir.down','Down')],['ramp',tr('speed.rampMode','Ramp')]].forEach(([k,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(P.tempoMode===k?' active':'');
    b.textContent=label;
    b.onclick=()=>{
      P.tempoMode=k;
      // whichever kind, it begins from the tempo you are looking at
      P.rampFrom=(k==='off')?null:state.bpm;
      buildSpeedControls();updatePracticeInfo();refreshSectionSummaries();
    };
    row.appendChild(b);
  });
  gridify(row);

  const every=document.getElementById('speed-every');
  if(every&&!every.options.length){
    /* The word goes beside the roller, not inside it — the ramp under this line
       has always read that way and this one now reads the same. The first
       option is not a number of minutes, so the word steps aside for it. */
    every.appendChild(new Option(passWord(),'pass'));
    for(let i=1;i<=RAMP_MAX_MIN;i++)every.appendChild(new Option(String(i),String(i)));
    every.addEventListener('change',()=>{
      P.tempoEvery=every.value==='pass'?'pass':parseInt(every.value,10);
      buildSpeedControls();updatePracticeInfo();refreshSectionSummaries();
    });
  }
  /* Built once, but the first option's word is not fixed: it says pass or round
     depending on what is in rotation, and that changes while the app is open —
     and again when the language does. */
  if(every&&every.options.length){
    const w=passWord();
    if(every.options[0].textContent!==w)every.options[0].textContent=w;
  }
  const everyUnit=document.getElementById('speed-every-unit');
  if(everyUnit)everyUnit.style.display=(P.tempoEvery==='pass')?'none':'';
  if(every)every.classList.toggle('palavra',P.tempoEvery==='pass');
  const rmin=document.getElementById('ramp-min');
  if(rmin&&!rmin.options.length){
    for(let i=1;i<=RAMP_MAX_MIN;i++)rmin.appendChild(new Option(i,i));
    rmin.addEventListener('change',()=>{
      P.rampMinutes=parseInt(rmin.value,10)||10;
      buildSpeedControls();updatePracticeInfo();refreshSectionSummaries();
    });
  }
  if(every)every.value=P.tempoEvery==='pass'?'pass':String(P.tempoEvery);
  if(rmin)rmin.value=String(P.rampMinutes);
  const amt=document.getElementById('speed-amount');
  if(amt&&document.activeElement!==amt)amt.value=P.tempoStep;
  const to=document.getElementById('ramp-to');
  if(to&&document.activeElement!==to)to.value=P.rampTo;

  const steps=document.getElementById('speed-steps');
  const ramp=document.getElementById('speed-ramp');
  if(steps)steps.style.display=(P.tempoMode==='up'||P.tempoMode==='down')?'':'none';
  if(ramp)ramp.style.display=P.tempoMode==='ramp'?'':'none';

  const info=document.getElementById('speed-info');
  if(info)info.textContent=speedSentence();

  // there is no root to move when the metronome plays alone
  const rb=document.getElementById('rootmove-block');
  // moving the key a fourth at a time is a thing scales and arpeggios do; in
  // Free there is no key to move, and it was offered there doing nothing
  if(rb)rb.style.display=(state.mode==='scale'||state.mode==='arpeggio')?'':'none';
}
// The whole setting in one line, because none of it is obvious from the fields
function speedSentence(){
  const P=state.practice;
  if(P.tempoMode==='ramp'){
    const from=P.rampFrom==null?state.bpm:P.rampFrom;
    if(from===P.rampTo)return tr('speed.nowhere','nowhere to go \u2014 pick a different tempo to reach');
    return tr('speed.ramp','{from} to {to} BPM over {mins}, a little every beat',
      {from:from,to:P.rampTo,mins:tr('speed.minutes',{one:'{n} minute',other:'{n} minutes'},{n:P.rampMinutes})});
  }
  if(!tempoStepping())return '';
  const sign=P.tempoMode==='down'?'\u2212':'+';
  const when=P.tempoEvery==='pass'
    ? tr('speed.everyPass','every {what}',{what:passLabel()})
    : tr('speed.everyMinutes',{one:'every {n} minute',other:'every {n} minutes'},{n:P.tempoEvery});
  return tr('speed.step','{sign}{step} BPM {when}, between {lo} and {hi}',
    {sign:sign,step:P.tempoStep,when:when,lo:BPM_MIN,hi:BPM_MAX});
}
// kept under its old name: a dozen places call it when the pass length changes
function buildTempoStepRow(){buildSpeedControls();}

/* A count-in is a whole number of bars of click before the notes come in, and
   it can be asked for again whenever a pass hands over to the next key or the
   next mode — which is the moment you need to find the new starting note. */
/* One bar or two. Eight was a number nobody used and a row of boxes nobody
   read. */
const COUNT_MAX=2;
/* ---------- the roller ----------
   Every <select> in the app keeps holding the value and firing the change; it
   just stops being the thing you press. See the note by .roller-host. */
let rollerAlvo=null,rollerParar=null;
function rollerFecha(){
  const back=document.getElementById('roller-back');
  if(back)back.hidden=true;
  if(rollerAlvo){const t=rollerAlvo;rollerAlvo=null;const tap=t.parentNode&&t.parentNode.querySelector('.roller-tap');if(tap)tap.focus();}
  rollerAlvo=null;
}
function rollerEscolhe(sel,valor){
  /* Normally a value that has not moved has nothing to say. Start from is the
     exception: it stays on the style it copied, so choosing that same one again
     is a request to copy it again, and it has to be heard. */
  const outra=sel.value!==valor;
  sel.value=valor;
  if(outra||sel.dataset.repick)sel.dispatchEvent(new Event('change',{bubbles:true}));
}
function rollerAbre(sel){
  const back=document.getElementById('roller-back');
  if(!back||!sel.options.length||sel.disabled)return;
  rollerAlvo=sel;
  const box=back.querySelector('.roller-box');
  const scroll=back.querySelector('.roller-scroll');
  scroll.innerHTML='';
  /* One blank row at each end, so the first and the last value can reach the
     middle of a three-row window like every other one. */
  const vazio=()=>{const d=document.createElement('div');d.className='roller-item';d.setAttribute('aria-hidden','true');return d;};
  scroll.appendChild(vazio());
  const itens=[];
  for(const o of sel.options){
    const d=document.createElement('div');
    d.className='roller-item';d.textContent=o.textContent;d.dataset.v=o.value;
    d.setAttribute('role','option');
    d.onclick=()=>{rollerEscolhe(sel,o.value);rollerFecha();};
    scroll.appendChild(d);itens.push(d);
  }
  scroll.appendChild(vazio());
  const marca=()=>{
    const meio=scroll.scrollTop+scroll.clientHeight/2;
    let perto=null,dist=1e9;
    itens.forEach(d=>{
      const c=d.offsetTop+d.offsetHeight/2,q=Math.abs(c-meio);
      if(q<dist){dist=q;perto=d;}
    });
    itens.forEach(d=>d.classList.toggle('on',d===perto));
    return perto;
  };
  let t=null;
  scroll.onscroll=()=>{
    const perto=marca();
    clearTimeout(t);
    // write it back once the wheel has come to rest, not on every frame
    t=setTimeout(()=>{if(rollerAlvo===sel&&perto)rollerEscolhe(sel,perto.dataset.v);},140);
  };
  back.hidden=false;
  box.classList.toggle('viva',sel.classList.contains('active'));
  /* Over the control: the middle row lands on the value it replaces, and the
     column is exactly as wide as the control it came out of. */
  const r=sel.getBoundingClientRect();
  box.style.width=Math.max(r.width,58)+'px';
  box.style.left='0px';box.style.top='0px';
  const b=box.getBoundingClientRect();
  const win=back.querySelector('.roller-win').getBoundingClientRect();
  const acima=win.top-b.top;                       // padding above the window
  let esq=r.left+r.width/2-b.width/2;
  let topo=r.top+r.height/2-(acima+48);            // 48 = half of three rows
  /* Held inside what can be seen, which on a phone is not what innerHeight
     says: the browser's bar is drawn over the foot of the window, so a wheel
     opened low on the screen was being pushed down under it. */
  const vv=window.visualViewport;
  const janH=vv?vv.height:innerHeight, janW=vv?vv.width:innerWidth;
  esq=Math.max(8,Math.min(esq,janW-b.width-8));
  topo=Math.max(8,Math.min(topo,janH-b.height-8));
  box.style.left=Math.round(esq)+'px';
  box.style.top=Math.round(topo)+'px';
  const actual=itens.find(d=>d.dataset.v===sel.value)||itens[0];
  scroll.scrollTop=actual.offsetTop-(scroll.clientHeight-actual.offsetHeight)/2;
  marca();
  rollerParar=itens;
  scroll.focus({preventScroll:true});
}
function rollerTeclas(e){
  if(!rollerAlvo)return;
  const scroll=document.querySelector('#roller-back .roller-scroll');
  if(e.key==='Escape'){e.preventDefault();rollerFecha();return;}
  if(e.key==='Enter'){e.preventDefault();rollerFecha();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    const itens=rollerParar||[];
    const i=itens.findIndex(d=>d.classList.contains('on'));
    const j=Math.max(0,Math.min(itens.length-1,i+(e.key==='ArrowDown'?1:-1)));
    const d=itens[j];
    if(d)scroll.scrollTop=d.offsetTop-(scroll.clientHeight-d.offsetHeight)/2;
  }
}
function montaRoladores(){
  document.querySelectorAll('select.sig-select').forEach(sel=>{
    if(sel.parentNode&&sel.parentNode.classList.contains('roller-host'))return;
    const host=document.createElement('span');
    host.className='roller-host';
    sel.parentNode.insertBefore(host,sel);
    host.appendChild(sel);
    const tap=document.createElement('button');
    tap.type='button';
    tap.className='roller-tap';
    tap.setAttribute('aria-label',sel.getAttribute('aria-label')||'');
    tap.onclick=()=>{if(!sel.disabled)rollerAbre(sel);};
    host.appendChild(tap);
  });
  const back=document.getElementById('roller-back');
  if(back&&!back.dataset.pronto){
    back.dataset.pronto='1';
    back.onclick=e=>{if(e.target===back)rollerFecha();};
    document.addEventListener('keydown',rollerTeclas);
  }
}

function buildGapRow(){
  const row=document.getElementById('gap-row');
  if(!row)return;
  const P=state.practice;
  row.innerHTML='';
  [['off',tr('common.off','Off')],['light',tr('gap.light','Light')],
   ['normal',tr('gap.normal','Normal')],['heavy',tr('gap.heavy','Heavy')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className=(P.gapMode===v?'active':'');
    b.textContent=label;
    b.onclick=()=>{P.gapMode=v;buildGapRow();refreshSectionSummaries();};
    row.appendChild(b);
  });
  gridify(row);
  const line=document.getElementById('gap-when-line');
  if(line)line.style.display=(P.gapMode==='off')?'none':'';
  const mins=document.getElementById('gap-mins');
  if(mins&&(!mins.options.length||mins.dataset.lang!==LANG)){
    const liga=!mins.options.length;
    mins.innerHTML='';mins.dataset.lang=LANG;
    /* The number in the roller and the word beside it, the way the ramp reads
       and every other roller in the app now reads. The first option is not a
       number of minutes, so the word steps aside for it. */
    mins.appendChild(new Option(tr('gap.now','at once'),'0'));
    [2,5,10,15,20,30].forEach(n=>mins.appendChild(new Option(String(n),String(n))));
    if(liga)mins.addEventListener('change',()=>{
      P.gapMinutes=parseInt(mins.value,10)||0;
      buildGapRow();refreshSectionSummaries();
    });
  }
  if(mins){
    mins.value=String(P.gapMinutes|0);
    /* A roller holding a word takes reading size, not the display size the
       numbers take. */
    mins.classList.toggle('palavra',(P.gapMinutes|0)===0);
    const u=document.getElementById('gap-mins-unit');
    if(u)u.style.display=((P.gapMinutes|0)===0)?'none':'';
  }
  const one=document.getElementById('gap-one-row');
  if(one){
    one.innerHTML='';
    [[true,tr('gap.keepOne','Keep the 1')],[false,tr('gap.dropAll','Drop it too')]].forEach(([v,label])=>{
      const b=document.createElement('button');
      b.className=(!!P.gapKeepOne===v?'active':'');
      b.textContent=label;
      b.onclick=()=>{P.gapKeepOne=v;buildGapRow();refreshSectionSummaries();};
      one.appendChild(b);
    });
    gridify(one);
  }
  const info=document.getElementById('gap-info');
  if(info)info.textContent=P.gapMode==='off'?''
    :((P.gapMinutes|0)
       ? tr('gap.hintOver','Whole to begin with, and thinner as the minutes go by. It keeps counting either way.')
       : tr('gap.hintNow','It keeps counting — come back in where it comes back.'));
}
/* A row of choices, drawn the way every page draws one: a button each, the
   chosen one wearing the selection. Written once because the wheels it replaces
   were each written out by hand — a menu you have to open to see is the one
   shape the pages were meant to end. */
function linhaDeEscolhas(host,itens,ativo,escolhe){
  if(!host)return;
  host.innerHTML='';
  itens.forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(String(ativo)===String(v)?' active':'');
    b.type='button';
    b.textContent=label;
    b.onclick=()=>escolhe(v);
    host.appendChild(b);
  });
  gridify(host);
}
function buildCountRow(){
  const caixas=document.getElementById('count-bars-row');
  const row=document.getElementById('count-between-row');
  const line=document.getElementById('count-between-line');
  if(!caixas||!row)return;
  /* A count-in kept from before this was one bar or two — or read out of a
     saved exercise written then — would have no button to change it back. */
  if((state.countBars|0)>COUNT_MAX)state.countBars=COUNT_MAX;
  const opcoes=[[0,tr('common.off','Off')]];
  for(let i=1;i<=COUNT_MAX;i++)opcoes.push([i,String(i)]);
  linhaDeEscolhas(caixas,opcoes,state.countBars||0,v=>{
    state.countBars=parseInt(v,10)||0;
    buildCountRow();refreshSectionSummaries();
  });
  // nothing to ask about if there is no count-in, and nothing to count between
  // if the notes never hand over
  const canBetween=state.countBars>0&&!notesSilent();
  line.style.display=canBetween?'':'none';
  row.innerHTML='';
  if(!canBetween)return;
  /* Three of these are about the exercise changing under you. The fourth is
     about it coming round again unchanged — a scale on its own never changes,
     so nothing else here can give it a count-in, and looping one for half an
     hour with no bar line to come in on is exactly when you want one. */
  [['off',tr('common.off','Off')],['round',tr('count.eachRound','Each round')],
   ['key',tr('count.newKey','New key')],['change',tr('count.anyChange','Any change')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+((state.countWhen||'off')===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{state.countWhen=v;buildCountRow();refreshSectionSummaries();};
    row.appendChild(b);
  });
  gridify(row);
}

const PASS_MAX=32;
function poePassCount(n){
  state.practice.passCount=Math.max(1,Math.min(PASS_MAX,Math.round(n)||1));
  buildPassRow();buildTempoStepRow();updatePracticeInfo();refreshSectionSummaries();
}
function buildPassRow(){
  const num=document.getElementById('pass-num');
  const row=document.getElementById('pass-unit-row');
  const block=document.getElementById('pass-block');
  if(!num||!row)return;
  /* Only a pulse without notes needs to be told what a pass is — Metro, and now
     Drone, where the metronome runs over a held note and nothing comes round on
     its own either. */
  if(block)block.style.display=pulseOnly()?'':'none';
  const menos=document.getElementById('pass-less'),mais=document.getElementById('pass-more');
  if(menos&&!menos.onclick)menos.onclick=()=>poePassCount(passCount()-1);
  if(mais&&!mais.onclick)mais.onclick=()=>poePassCount(passCount()+1);
  num.textContent=String(passCount());
  row.innerHTML='';
  /* Under a polyrhythm there is nothing to choose: what is counted is the
     cycle. The two words go, and a line says what the number means. */
  const ciclos=passUnit()==='cycle';
  const info=document.getElementById('pass-info');
  if(info)info.textContent=ciclos?tr('pass.cycles','cycles of the polyrhythm'):'';
  row.style.display=ciclos?'none':'';
  if(ciclos)return;
  [['bar',tr('pass.bars','Bars')],['beat',tr('pass.beats','Beats')]].forEach(([k,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.practice.passUnit===k?' active':'');
    b.textContent=label;
    b.onclick=()=>{state.practice.passUnit=k;buildPassRow();buildTempoStepRow();updatePracticeInfo();refreshSectionSummaries();};
    row.appendChild(b);
  });
}

function setTempoStep(n){
  state.practice.tempoStep=Math.max(1,Math.min(TEMPO_STEP_MAX,Math.round(n)||1));
  buildSpeedControls();updatePracticeInfo();refreshSectionSummaries();
}
function setRampTo(n){
  state.practice.rampTo=Math.max(BPM_MIN,Math.min(BPM_MAX,Math.round(n)||BPM_MIN));
  buildSpeedControls();updatePracticeInfo();refreshSectionSummaries();
}

function updatePracticeInfo(){
  const el=document.getElementById('practice-info');if(!el)return;
  const bits=[];
  if(listEnabled())bits.push(tr('practice.items',
    {one:'{n} item in rotation',other:'{n} items in rotation'},{n:activeList().length}));
  if(state.practice.rootMove==='fourths')bits.push((listEnabled()||subdivListOn())
    ? tr('practice.fourthsCycle','root up a 4th after the full cycle')
    : tr('practice.fourthsPass','root up a 4th each pass'));
  if(modesRunOn())bits.push(modesSnake()
    ? tr(state.practice.modesTour==='oneway'?'modes.tourOne':'modes.tour',
         state.practice.modesTour==='oneway'
           ? '{n} modes of {key}, one octave each, one way'
           : '{n} modes of {key} and back, one octave each',
         {n:Object.keys(SCALES[state.scaleGroup]).length,key:modesKeyName()})
    : (state.direction==='down'
        ? tr('modes.runningDown','{n} modes of {key}, one octave each, closing on the first an octave down',
             {n:Object.keys(SCALES[state.scaleGroup]).length,key:modesKeyName()})
        : tr('modes.running','{n} modes of {key}, one octave each, closing on the first an octave up',
             {n:Object.keys(SCALES[state.scaleGroup]).length,key:modesKeyName()})));
  /* Which of the two Up-Down means here is worth a line of its own: the boxes
     say Alternate or Each both ways, and this says what that does to the run. */
  if(modesRunOn()&&modesSnake())
    bits.push(state.bothWays
      ? tr('modes.eachBoth','each mode up and back down before the next')
      : tr('modes.alternate','one mode up, the next one down'));
  if(state.poly.on&&state.poly.notesFollow==='alt')
    bits.push(tr('practice.swapBars',
      {one:'the notes change layer every bar',
       other:'the notes change layer every {n} bars'},{n:followBars()}));
  if(subdivListOn()&&state.practice.subdivList.length>1)
    /* The way round is named only where there is one to name: with the return
       leg off, the figures are simply played in the order he wrote them, and
       "(up)" beside them was answering a question nobody is asked any more. */
    bits.push(subdivDirNow()==='updown'
      ? tr('practice.figures',
          {one:'{n} rhythmic figure ({dir}) within each mode',
           other:'{n} rhythmic figures ({dir}) within each mode'},
          {n:subdivOrder().length,dir:dirLabel('updown').toLowerCase()})
      : tr('practice.figuresPlain',
          {one:'{n} rhythmic figure within each mode',
           other:'{n} rhythmic figures within each mode'},
          {n:subdivOrder().length}));

  if(runsOnce())bits.push(roundPasses()>1
    ? tr('practice.onceOf','stops after all {n} passes',{n:roundPasses()})
    : tr('practice.onceOne','stops after one pass'));
  el.textContent=bits.length?bits.join(' · '):tr('practice.unchanged','Repeats unchanged.');
}

// In Single mode one button is lit; in Study list mode every chosen button is
// lit and numbered, and the one currently sounding turns green.
/* One family open at a time, so the panel never fills up again. Each closed
   box says what is chosen inside it, so folding one away never hides a
   selection — which matters most in Study list mode, where picks can be
   spread across several families. */
function initFamilies(){
  document.querySelectorAll('details.fam').forEach(d=>{
    d.addEventListener('toggle',()=>{
      if(d.open){
        document.querySelectorAll('details.fam').forEach(o=>{
          if(o!==d&&o.open&&o.parentElement===d.parentElement)o.open=false;
        });
        revealPanel(d);
      }
      refreshFamilySummaries();
    });
  });
}

/* The blue note is one switch for both pentatonics rather than two more scales
   in the list: it is the same decision either way, and a list of four where two
   are the other two plus a note reads as four unrelated things. */
function buildBlueRow(){
  const row=document.getElementById('blue-row');
  if(!row)return;
  row.innerHTML='';
  [[false,tr('common.off','Off')],[true,tr('common.on','On')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.blueNotes===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{
      state.blueNotes=v;
      buildBlueRow();clampStartDeg();renderPitchPickers();updateInfo();
      refreshSequence();refreshSectionSummaries();restartIfPlaying();
    };
    row.appendChild(b);
  });
  gridify(row);
  const info=document.getElementById('blue-info');
  if(info)info.textContent=state.blueNotes
    ? tr('blue.on','a flat third over the major, a flat fifth over the minor \u2014 six notes')
    : tr('blue.off','five notes, as written');
}

/* Changing what a note is called repaints every place one is written. Nothing
   sounding is touched: the pitch did not move, only the word for it. */
function setNoteNames(k){
  if(!NOTE_STYLES[k]||state.noteNames===k)return;
  state.noteNames=k;
  notesChosen=true;
  try{localStorage.setItem('scaletune-studio-notes',k);}catch(e){}
  repaintNoteNames();
}
function repaintNoteNames(){
  // the tonic row is re-labelled by renderPitchPickers, not rebuilt: building it
  // again would append a second set of buttons
  buildDroneGrid();buildFreeGrid();
  renderPitchPickers();updateInfo();
  refreshSectionSummaries();updateRotationPanel();updateDroneReadout();
  document.querySelectorAll('#notenames-row .pick-btn').forEach(b=>
    b.classList.toggle('active',b.dataset.style===state.noteNames));
  buildTunerControls();          // its key list is note names too
}

function familyMembers(fam){
  return SCALES[fam]?Object.keys(SCALES[fam]):(CHORDS[fam]?Object.keys(CHORDS[fam]):[]);
}

function refreshFamilySummaries(){
  document.querySelectorAll('details.fam').forEach(d=>{
    const el=d.querySelector('.fam-sum');if(!el)return;
    const fam=d.dataset.fam, names=familyMembers(fam);
    if(useListOn()){
      const n=activeList().filter(x=>x.group===fam&&names.indexOf(x.name)>=0).length;
      el.textContent=n?'· '+tr('fam.chosen','{n} chosen',{n:n}):'';
    } else {
    const cur=state.mode==='scale'?state.scaleName:state.chordName;
      el.textContent=(cur&&names.indexOf(cur)>=0)?'· '+(state.mode==='arpeggio'?chordLabel(cur):scaleLabel(cur)):'';
    }
  });
}

// Open the box holding what is currently selected, so a fresh selection or a
// progression stepping to another family is never hidden behind a closed box.
function revealActiveFamily(){
  const fam=playingKind()==='chord'?state.chordGroup:state.scaleGroup;
  if(!fam)return;
  const d=document.querySelector('details.fam[data-fam="'+fam+'"]');
  if(!d||d.open||d.offsetParent===null)return;
  // the app opening it, following the rotation: it opens where it is
  selfOpening=true;
  d.open=true;
  setTimeout(()=>{selfOpening=false;},0);
}

function paintSetButtons(selector,attr,forMode){
  const mine=state.mode===forMode;
  const list=activeList();
  const kind=forMode==='scale'?'scale':'chord';
  const current=forMode==='scale'?state.scaleName:state.chordName;
  document.querySelectorAll(selector).forEach(b=>{
    // the name is the key, kept on the button; what is written on it is the
    // reading of that key in the language on the screen
    const name=b.dataset[attr];
    const shown=kind==='scale'?scaleLabel(name):chordLabel(name);
    b.classList.remove('active','now');
    if(!mine){b.textContent=shown;return;}
    if(useListOn()){
      // the list holds both kinds, so a chord called Major is not a scale of it
      const at=[];
      list.forEach((x,j)=>{if(x.name===name&&(x.kind||'scale')===kind)at.push(j);});
      if(at.length){
        b.classList.add(at.indexOf(studyIdx)>=0&&state.playing?'now':'active');
        b.classList.add('numbered');
        // every place it appears, since the same thing can be in twice
        b.innerHTML='<span class="idx">'+at.map(j=>j+1).join(',')+'</span>'+shown;
      } else b.textContent=shown;
    } else {
      b.textContent=shown;
      if(name===current)b.classList.add('active');
    }
  });
}

function renderPitchPickers(){
  document.querySelectorAll('#root-row .tonic-btn').forEach(b=>{
    b.classList.toggle('active',b.dataset.root===state.root);
    b.textContent=rootLabelFor(NOTES.indexOf(b.dataset.root));   // Db, not C#
  });
  paintSetButtons('[data-scale]','scale','scale');
  paintSetButtons('[data-chord]','chord','arpeggio');
  buildListModeRow();
  /* Running the modes is only possible for some choices, so the row that offers
     it has to be built again whenever the choice changes — otherwise it stays
     greyed out from before the scale was picked. */
  buildRootMoveRow();
  refreshFamilySummaries();
  updateRotationPanel();

  const spanRow=document.getElementById('span-row');spanRow.innerHTML='';
  SPANS.forEach(s=>{
    const b=document.createElement('button');
    // one octave each is the exercise; over two the next mode would begin where
    // the ear has lost the thread of the one before
    const off=exceedsRange({span:s})||(modesRunOn()&&s!==1);
    b.className='pick-btn'+(s===state.span?' active':'')+(off?' disabled':'');
    b.textContent=tr('range.octaves',{one:'{n} octave',other:'{n} octaves'},{n:s});
    if(off)b.title=modesRunOn()&&!exceedsRange({span:s})
      ?tr('modes.oneOctave','Each mode runs one octave from its own note')
      :tr('range.tooHighStart','Would go above C8 from this start octave');
    else b.onclick=()=>{state.span=s;state.spanWanted=s;renderPitchPickers();refreshSequence();restartIfPlaying();};
    spanRow.appendChild(b);
  });

  const octRow=document.getElementById('rootoct-row');octRow.innerHTML='';
  ROOT_OCTS.forEach(o=>{
    const b=document.createElement('button');
    const off=exceedsRange({rootOct:o});
    b.className='pick-btn'+(o===state.rootOct?' active':'')+(off?' disabled':'');
    b.textContent=o;
    if(off)b.title=tr('range.tooHighSpan','Would go above C8 with {n} octaves',{n:state.span});
    else b.onclick=()=>{state.rootOct=o;state.rootOctWanted=o;renderPitchPickers();refreshSequence();restartIfPlaying();};
    octRow.appendChild(b);
  });

  buildSeqCustom();
  const patRow=document.getElementById('seqpat-row');
  if(patRow){
    patRow.innerHTML='';
    SEQ_PATTERNS.forEach(sp=>{
      const b=document.createElement('button');
      b.className='pick-btn'+(state.seqPattern===sp.k?' active':'');
      b.textContent=lab('seqpat',sp.k,sp.label);
      b.onclick=()=>{
        const era=modesRunOn();
        state.seqPattern=sp.k;
        /* The modes cannot run over a shape, and a choice of yours must not
           change without your being told it changed. */
        if(era&&patternOn()){
          state.practice.rootMove='stay';
          buildRootMoveRow();
          setStatus(tr('modes.dropped','Through the modes is off: a shape already walks every degree.'));
          setTimeout(()=>setStatus(''),3000);
        }
        clampRange();renderPitchPickers();refreshSequence();
        refreshSectionSummaries();restartIfPlaying();
      };
      patRow.appendChild(b);
    });
    gridify(patRow);
  }
  const patInfoEl=document.getElementById('seqpat-info');
  if(patInfoEl)patInfoEl.textContent=seqPatternSentence();

  const dirRow=document.getElementById('dir-row');dirRow.innerHTML='';
  /* All four, whatever is being played. A pattern turns at the end of the
     exercise because the shape has nowhere to go past it, and for a while that
     was taken to mean the run itself must come back — so Up-Down and Down-Up
     were hidden and Up came back anyway. Turning the shape and coming back
     down are two different things: thirds up the octave and stop is as real an
     exercise as thirds up and back. */
  DIRECTIONS.forEach(d=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(d.k===state.direction?' active':'');
    b.textContent=dirLabel(d.k);
    b.onclick=()=>{state.direction=d.k;buildModesTourRow();renderPitchPickers();
      refreshSequence();restartIfPlaying();};
    dirRow.appendChild(b);
  });

  const degRow=document.getElementById('startdeg-row');degRow.innerHTML='';
  const degrees=activeDegrees();
  if(degrees){
    rebuildSpelling();
    const rootIdx=NOTES.indexOf(state.root);
    /* During a run through the modes each one starts on its own tonic, which is
       the whole point of it — so this says so rather than accepting a choice it
       would overwrite at the next handover. */
    const locked=modesRunOn();
    /* On a chord the degree you start from IS the inversion — starting on the
       third is the first inversion — so it is named that way rather than making
       the player translate. On a scale it stays the note it is. */
    const chord=playingKind()==='chord';
    degrees.forEach((d,i)=>{
      const b=document.createElement('button');
      const off=locked&&i!==0;
      b.className='pick-btn'+(i===state.startDeg?' active':'')+(off?' disabled':'');
      b.textContent=chord
        ? (i===0?tr('inv.root','Root'):tr('inv.n','{n}',{n:i}))+' · '+bareName((rootIdx+d)%12)
        : bareName((rootIdx+d)%12);
      if(off)b.title=tr('modes.ownTonic','Each mode starts on its own tonic');
      else b.onclick=()=>{state.startDeg=i;renderPitchPickers();refreshSequence();restartIfPlaying();};
      degRow.appendChild(b);
    });
  }
  /* Only a chord asks it: a scale that stopped a degree short of its octave
     would just be a scale missing a note. */
  const topLine=document.getElementById('arptop-line');
  if(topLine){
    const chordNow=playingKind()==='chord';
    topLine.style.display=chordNow?'':'none';
    if(chordNow){
      const row=document.getElementById('arptop-row');row.innerHTML='';
      [[true,tr('arp.withTop','Come home')],[false,tr('arp.noTop','Stop on the chord')]]
        .forEach(([v,label])=>{
          const b=document.createElement('button');
          b.className='pick-btn'+(!!state.arpTop===v?' active':'');
          b.textContent=label;
          b.onclick=()=>{state.arpTop=v;renderPitchPickers();refreshSequence();restartIfPlaying();};
          row.appendChild(b);
        });
      gridify(row);
    }
  }
  buildTurnRow('turn-line','turn-row',()=>state.direction);
  buildBothWaysRow();
  const degLabel=document.getElementById('startdeg-label');
  if(degLabel)degLabel.textContent=(playingKind()==='chord')
    ? tr('sec.inversion','Inversion') : tr('start-on','Start On');
  /* How far the tour goes is a question only while the modes are running, and
     picking a shape ends that. It used to be asked from the direction row and
     from the root-movement row alone, so a shape chosen after the question
     appeared left it on screen — still answerable, about a run that was no
     longer happening. It belongs with everything else that is redrawn here. */
  buildModesTourRow();
  updateInfo();
  updatePracticeInfo();
  refreshSectionSummaries();
  updateRotationPanel();
}

function updateInfo(){
  const degrees=activeDegrees();
  const el=document.getElementById('pitch-info');
  if(!degrees){el.textContent='';return;}
  rebuildSpelling();
  const rootIdx=NOTES.indexOf(state.root);
  const name=state.mode==='scale'?scaleLabel(state.scaleName):chordLabel(state.chordName);
  el.textContent=tr('pitch.line','{key} {name} — {notes}',
    {key:bareName(rootIdx),name:name,notes:degrees.map(d=>bareName((rootIdx+d)%12)).join(', ')});
}

function clearPitch(){
  if(state.mode==='scale'){state.scaleGroup=null;state.scaleName=null;}
  else{state.chordGroup=null;state.chordName=null;}
  /* The list holds both kinds now, so Clear in the Scales panel drops the scales
     from it and leaves the chords where they are. */
  const kind=state.mode==='arpeggio'?'chord':'scale';
  setActiveList(activeList().filter(x=>(x.kind||'scale')!==kind));
  if(!activeList().length)state.listKind=null;
  studyIdx=0;
  state.startDeg=0;
  if(state.playing){state.playing=false;setPlayUI(false);stopPlayback();}
  renderPitchPickers();refreshSequence();
}

/* Everything you have chosen, in one go: the scale, the chord, the whole study
   list, the drone's notes, the free notes and every accent. It asks first,
   because it undoes more than any other button in the app — the second tap
   within four seconds is the one that does it.

   What it does NOT touch is what you built rather than chose: the pattern you
   wrote, the mixer, the tempo and the metronome's settings. Those are work, not
   a selection. */

/* ---------- free UI ---------- */
// The chromatic grid begins on the chosen root, so a pattern in F reads
// F F# G ... rather than always starting at C.
function freeOrder(){
  const i=NOTES.indexOf(state.freeRoot);
  return[...NOTES.slice(i),...NOTES.slice(0,i)];
}

/* A new root moves what is already there to it. Twelve notes chosen one by one
   are a shape — a scale, a voicing, a set of intervals he built — and the root
   above them is what that shape is measured from, so changing it is asking for
   the same shape somewhere else, not for an empty grid. It used to wipe the
   selection, which meant the only way to hear his own shape in another key was
   to build it again note by note.

   Everything keeps its distance from the root in semitones, octaves included: a
   note a tenth above the root is a tenth above the new one. The root moves by
   the shorter way round — C to B goes down a semitone rather than up eleven —
   so the shape stays where the hand left it. And because the grid is laid out
   from the root, every note comes back to the square it was on. */
function transpoeFree(novo){
  const antigo=state.freeRoot;
  state.freeRoot=novo;
  const nomes=Object.keys(state.freeSelected);
  if(!nomes.length||novo===antigo)return;
  let passo=NOTES.indexOf(novo)-NOTES.indexOf(antigo);
  if(passo>6)passo-=12; else if(passo<-6)passo+=12;
  /* Every note by the same step: the distances between them, and to the root,
     are what that leaves untouched. */
  let abs=nomes.map(n=>semitone(n,state.freeSelected[n])+passo);
  /* The shape as a whole goes up or down an octave rather than being bent out
     of shape, if that is what it takes to keep it inside the range. */
  const alto=()=>octOf(Math.max.apply(null,abs)),baixo=()=>octOf(Math.min.apply(null,abs));
  let guarda=0;
  while(alto()>OCT_MAX&&baixo()-1>=OCT_MIN&&guarda++<8)abs=abs.map(a=>a-12);
  guarda=0;
  while(baixo()<OCT_MIN&&alto()+1<=OCT_MAX&&guarda++<8)abs=abs.map(a=>a+12);
  const fora={};
  abs.forEach(a=>{fora[pcOf(a)]=Math.max(OCT_MIN,Math.min(OCT_MAX,octOf(a)));});
  state.freeSelected=fora;
}
function buildFreeGrid(){
  const rootRow=document.getElementById('free-root-row');rootRow.innerHTML='';
  NOTES.forEach(n=>{
    const b=document.createElement('button');
    b.className='tonic-btn'+(n===state.freeRoot?' active':'');
    b.textContent=spelledText(DEFAULT_SPELL[NOTES.indexOf(n)]);
    // picking a new root carries the shape over to it
    b.onclick=()=>{transpoeFree(n);buildFreeGrid();refreshSequence();restartIfPlaying();};
    rootRow.appendChild(b);
  });
  const grid=document.getElementById('free-grid');grid.innerHTML='';
  const order=freeOrder();
  order.forEach(n=>{const d=document.createElement('div');d.id='free-'+n.replace('#','s');grid.appendChild(d);});
  order.forEach(renderFreeNote);
  fitNoteGrids();
  buildFreeRangeRows();
  refreshSectionSummaries();
}

function buildFreeRangeRows(){
  const spanRow=document.getElementById('free-span-row');spanRow.innerHTML='';
  SPANS.forEach(s=>{
    const b=document.createElement('button');
    const off=exceedsRange({freeSpan:s});
    b.className='pick-btn'+(s===state.freeSpan?' active':'')+(off?' disabled':'');
    b.textContent=tr('range.octaves',{one:'{n} octave',other:'{n} octaves'},{n:s});
    if(off)b.title=tr('range.tooHighFree','Would go above C8 from these octaves');
    else b.onclick=()=>{state.freeSpan=s;state.freeSpanWanted=s;buildFreeRangeRows();refreshSequence();restartIfPlaying();};
    spanRow.appendChild(b);
  });
  const dirRow=document.getElementById('free-dir-row');dirRow.innerHTML='';
  DIRECTIONS.forEach(d=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(d.k===state.freeDirection?' active':'');
    b.textContent=dirLabel(d.k);
    b.onclick=()=>{state.freeDirection=d.k;buildFreeRangeRows();refreshSequence();restartIfPlaying();};
    dirRow.appendChild(b);
  });
  buildTurnRow('free-turn-line','free-turn-row',()=>state.freeDirection);
  const topRow=document.getElementById('free-top-row');
  if(topRow){
    topRow.innerHTML='';
    [[true,tr('free.top.yes','Take the octave')],[false,tr('free.top.no','Stop on the last')]]
      .forEach(([v,label])=>{
        const b=document.createElement('button');
        b.className='pick-btn'+(!!state.freeTop===v?' active':'');
        b.textContent=label;
        b.onclick=()=>{state.freeTop=v;buildFreeRangeRows();refreshSequence();restartIfPlaying();};
        topRow.appendChild(b);
      });
    gridify(topRow);
  }
}

function renderFreeNote(n){
  const div=document.getElementById('free-'+n.replace('#','s'));if(!div)return;
  const sel=n in state.freeSelected,isRoot=n===state.freeRoot;
  div.className='note-btn'+(isRoot&&sel?' start':sel?' active':'');
  // The octave stepper only exists once the note is armed — otherwise nudging
  // it would silently add a note the user never picked.
  /* No word in the circle. Carl, 29-12-2026: "ja temos a informação em cima,
     fica redundante." The root is named on the row above the grid, and the
     button is still marked without it — .note-btn.start gives it the green
     border and the green text. A badge that repeats what the page already
     says is the one thing a button this size cannot afford. */
  div.innerHTML=
    noteInnerHTML(spelledText(DEFAULT_SPELL[NOTES.indexOf(n)]),sel,state.freeSelected[n]);
  div.querySelectorAll('.oct-btn').forEach(b=>{
    b.onpointerdown=e=>{
      e.stopPropagation();e.preventDefault();
      changeFreeOct(n,parseInt(b.dataset.oct));
    };
  });
  div.onpointerdown=e=>{
    if(e.target.closest&&e.target.closest('.oct-btn'))return;
    toggleFree(n);
  };
}

function changeFreeOct(n,dir){
  if(!(n in state.freeSelected))return;   // never enrol a note via the stepper
  state.freeSelected[n]=Math.max(OCT_MIN,Math.min(OCT_MAX,state.freeSelected[n]+dir));
  renderFreeNote(n);refreshSequence();restartIfPlaying();
}
function clearFree(){
  state.freeSelected={};
  buildFreeGrid();refreshSequence();
  restartIfPlaying();   // stops cleanly: the sequence is now empty
}

function toggleFree(n){
  if(n in state.freeSelected)delete state.freeSelected[n];
  else state.freeSelected[n]=FREE_DEFAULT_OCT;   // a fresh pick always starts at octave 3
  buildFreeGrid();refreshSequence();restartIfPlaying();
}

/* ---------- metronome dots ---------- */

function buildPolyBeats(){
  const P=state.poly;
  // Both layers start on the accent: the cross-rhythm only reads if you can
  // hear where each cycle begins and how the two pull apart from there.
  const fit=(arr,n)=>{const out=[];for(let i=0;i<n;i++)out[i]=(P.touched&&arr[i])||(i===0?'low':'high');return out;};
  P.accA=fit(P.accA||[],P.a);
  P.accB=fit(P.accB||[],P.b);
  renderPolyBeats();
}

/* Which of the two rows is carrying the notes, said the same way on the page
   where it is set and on the screen the metronome runs on — where, until now,
   the layer could change hands and nothing on the screen said so. */
function marcaQuemCarrega(){
  const leva=state.poly.on&&!pulseOnly();
  [['poly-row-a','pulse-poly-a','a'],['poly-row-b','pulse-poly-b','b']].forEach(([x,y,lado])=>{
    [x,y].forEach(id=>{
      const e=document.getElementById(id);
      if(e)e.classList.toggle('carries',leva&&polySegue()===lado);
    });
  });
}
function renderPolyBeats(){
  const P=state.poly;
  document.getElementById('poly-controls').style.display=P.on?'':'none';
  buildPolyModeRow();
  // these two decide their own visibility from the polyrhythm being on or off,
  // so they have to run either way — not only on the way in
  buildPolyNotesRow();buildPassRow();
  if(!P.on)return;
  const pa=document.getElementById('poly-a'),pb=document.getElementById('poly-b');
  if(pa.options.length)pa.value=String(P.a);
  if(pb.options.length)pb.value=String(P.b);
  const cyc=polyCycleLen();
  document.getElementById('poly-label').textContent=
    '· '+tr('poly.cycle','cycle {n}s',{n:cyc.toFixed(2)});
  /* Each fader wears the count of the layer it carries, so it is read against
     the row of pulses directly above it and not against a letter. */
  [['a',P.a],['b',P.b]].forEach(([l,n])=>{
    const lab=document.getElementById('polyvol-'+l+'-label');
    const sld=document.getElementById('polyvol-'+l);
    const out=document.getElementById('polyvol-'+l+'-out');
    const v=polyNivel(l);
    if(lab)lab.textContent=String(n);
    poeFader(sld,String(v));
    if(out)out.textContent=Math.round(v*100)+'%';
  });
  [['a',P.a,P.accA],['b',P.b,P.accB]].forEach(([layer,n,acc])=>{
    const row=document.getElementById('poly-row-'+layer);
    row.innerHTML='';
    for(let i=0;i<n;i++){
      const d=document.createElement('div');
      d.className='beat-dot'+(layer==='b'?' poly':'')+' acc-'+acc[i];
      d.title=tr('beat.tapPoly','Tap: accent it, then silence it');
      d.onclick=()=>{
        acc[i]=ACCENT_CYCLE[(ACCENT_CYCLE.indexOf(acc[i])+1)%ACCENT_CYCLE.length];
        P.touched=true;
        renderPolyBeats();
      };
      row.appendChild(d);
    }
    layoutBeats(row);
  });
  marcaQuemCarrega();
  renderPulse();     // the two layers changed, and the running display shows them
}

/* Click, or one of the styles. A style is not a second thing playing over the
   click: it takes its place, because two timekeepers are one too many. */
function buildGrooveRow(){
  const row=document.getElementById('groove-row');
  if(!row)return;
  const opcoes=[['click',tr('groove.click','Click')]]
    .concat(Object.keys(GROOVES).map(k=>[k,grooveLabel(k)]))
    .concat([['custom',tr('groove.custom','Custom')]]);   // the player's own
  linhaDeEscolhas(row,opcoes,state.groove,v=>setGroove(v));
  // the bar is the style's while one is playing, so it cannot be typed over
  const q=document.getElementById('sig-4');
  if(q){
    const locked=grooveOn()&&state.groove!=='custom';
    q.disabled=locked;
    q.title=locked?tr('sig.styleIsFour','the drum machine styles are written in four'):'';
  }
  const info=document.getElementById('groove-info');
  if(info){
    const G=grooveDef();
    info.style.display=G?'':'none';
    if(!G)info.textContent='';
    else if(state.groove==='custom')
      info.textContent=G.hits.length
        ? tr('groove.yours','yours: {bars}, {hits}, repeating',
            {bars:tr('pat.bars',{one:'{n} bar',other:'{n} bars'},{n:G.bars}),
             hits:tr('pat.hits',{one:'{n} hit',other:'{n} hits'},{n:G.hits.length})})
        : tr('groove.yoursEmpty','yours, and still empty — write it under Pattern');
    else info.textContent=(G.bars===2?tr('groove.twoBars','two bars of four'):tr('groove.oneBar','one bar of four'))+tr('groove.repeating',', repeating')
      +(state.density==='busy'?tr('groove.filledOut',', filled out')
        :(state.density==='light'?tr('groove.paredBack',', pared back'):''))
      +tr('groove.noFills',' — no fills, no breaks');
  }
  buildKitRow();buildDensityRow();buildHatRow();buildMixer();
}

/* ---------- the editor ----------

   The pattern is stored in twelfths, the same as the styles, so nothing is
   converted at playing time. A cell at editor step k is twelfth k*3 on the
   sixteenth grid and k*4 on the triplet grid. Changing grid quantises what is
   already written to the nearest cell of the new one rather than hiding it. */
// two letters, because the labels are competing with the cells for the width
const PAT_VOICES=[['k','BD'],['s','SN'],['h','HH'],['o','OH'],['d','RD'],['r','CL']];
const PAT_VELS=[0,0.2,0.55,1.0];        // off, ghost, middling, accented
let patBar=0;                            // which bar of the pattern is on screen
/* Whichever of the two is on the screen. Every hit in each of them sits on that
   one's own cells, so nothing is ever written between the cells you can see and
   the dots that used to say so are gone. */
const patHits=()=>state.custom.grid===12?state.custom.h12:state.custom.h16;
const patPut=a=>{if(state.custom.grid===12)state.custom.h12=a;else state.custom.h16=a;};
const patBars=()=>Math.max(1,(state.custom.grid===12?state.custom.b12:state.custom.b16)||1);
const patSetBars=n=>{if(state.custom.grid===12)state.custom.b12=n;else state.custom.b16=n;};
const patStep=()=>state.custom.grid===12?4:3;    // twelfths per cell
const patPerBeat=()=>state.custom.grid===12?3:4; // cells per beat
const patCells=()=>patPerBeat()*Math.max(1,state.sig);   // cells per bar
const patBarSpan=()=>Math.max(1,state.sig)*GRID;         // twelfths per bar

/* Reads either shape. A pattern saved before there were two of them has one
   list and the grid it was written on, so it goes into that one and the other
   starts empty — which is exactly what it was: a pattern in sixteenths, or a
   pattern in triplets. */
function patLoadInto(C,x){
  const ok=a=>Array.isArray(a)?a.filter(h=>Array.isArray(h)&&h.length===3):[];
  const n=(v,d)=>{const k=parseInt(v,10);return (k>=1&&k<=4)?k:d;};
  if(Array.isArray(x.h16)||Array.isArray(x.h12)){
    C.h16=ok(x.h16);C.h12=ok(x.h12);
  } else {
    const um=ok(x.hits);
    if(x.grid===12){C.h12=um;C.h16=[];}
    else{C.h16=um;C.h12=[];}
  }
  /* Each pattern's own length. Saved before there were two of them there is one
     number, which was the length of whichever one was written, so it is given
     to both — and the empty one is one bar of nothing either way. */
  const velho=n(x.bars,1);
  C.b16=n(x.b16,velho);C.b12=n(x.b12,velho);
}
function patAt(voice,pos){
  return patHits().find(h=>h[1]===voice&&h[0]===pos);
}
function patLevel(h){
  if(!h)return 0;
  for(let i=PAT_VELS.length-1;i>0;i--)if(h[2]>=PAT_VELS[i]-0.01)return i;
  return 1;
}
/* Copying a style in flattens it a little: its velocities become the three the
   editor has, and the two voices that are really other voices played differently
   — the ghost snare, the bossa's bass drum — become what they are. */
function patFromStyle(key){
  const G=GROOVES[key];
  if(!G)return;
  /* Keep the length you chose. A style is one bar or two, and taking its length
     would throw away a four-bar pattern the moment you asked to start from one;
     it is laid down repeatedly instead, up to the length you have, so four bars
     of rock is four bars of rock to work on. */
  if(patBars()<G.bars)patSetBars(G.bars);
  // the style is written in four; anything past the end of a shorter bar is left
  // behind rather than folded somewhere it was never meant to be
  const span=patBars()*patBarSpan(), styleSpan=G.bars*4*GRID;
  const hits=[];
  for(let at=0;at<span;at+=styleSpan){
    G.hits.forEach(h=>{
      const pos=at+h[0];
      if(pos>=span)return;
      const voice=h[1]==='g'?'s':(h[1]==='b'?'k':h[1]);
      const vel=h[1]==='g'?PAT_VELS[1]:(h[2]<0.3?PAT_VELS[1]:(h[2]<0.75?PAT_VELS[2]:PAT_VELS[3]));
      /* The styles are written in sixteenths. Copied into the triplet pattern
         they have to land on triplet cells, so they are put on the nearest one;
         where two arrive together the louder stays. Into the sixteenth pattern
         nothing moves, because nothing has to. */
      /* `cai`, not `at`: the loop outside is already using that name, and a
         const of the same name inside the callback put the whole callback in
         its own dead zone — every call threw, so copying a style in did
         nothing at all. */
      const step=patStep();
      const cai=Math.round(pos/step)*step;
      if(cai>=span)return;
      const had=hits.find(x=>x[0]===cai&&x[1]===voice);
      if(had){if(vel>had[2])had[2]=vel;return;}
      hits.push([cai,voice,vel]);
    });
  }
  patPut(hits.sort((a,b)=>a[0]-b[0]));
}
/* There is nothing off the grid any more, and nothing to mark. The two patterns
   are separate and each only ever holds cells of its own, so switching between
   them shows a whole pattern rather than one pattern with the other's notes
   showing through as dots — which is what could not be understood about it, and
   fairly: the dots played, and switching changed nothing you could hear. */
/* Writing used to cycle the cell through ghost, middling, accented and off, so
   one wrong tap cost three more to undo. It writes with a chosen level instead:
   an empty cell takes it, a cell that already has it is cleared, and a cell at
   some other level is changed to it. One tap either way, and a level is picked
   once for everything written at it. */
function patToggle(voice,pos){
  const h=patAt(voice,pos);
  const pen=Math.max(1,Math.min(3,state.custom.pen||2));
  const a=patHits().filter(x=>x!==h);
  if(!h||patLevel(h)!==pen)a.push([pos,voice,PAT_VELS[pen]]);
  a.sort((x,y)=>x[0]-y[0]);patPut(a);
}
function buildPatternEditor(){
  buildPatternList();
  const grid=document.getElementById('pat-grid');
  if(!grid)return;
  const bars=patBars(),cells=patCells(),step=patStep();
  if(patBar>=bars)patBar=0;

  const bsel=document.getElementById('pat-bars');
  if(bsel&&!bsel.options.length){
    [1,2,3,4].forEach(n=>bsel.appendChild(new Option(n,n)));
    bsel.addEventListener('change',()=>{
      patSetBars(Math.max(1,Math.min(4,parseInt(bsel.value,10)||1)));
      const span=patBars()*patBarSpan();
      patPut(patHits().filter(h=>h[0]<span));buildPatternEditor();refreshSectionSummaries();liveChange();
    });
  }
  if(bsel)bsel.value=String(bars);

  const grow=document.getElementById('pat-grid-row');
  if(grow){
    grow.innerHTML='';
    [[16,tr('fig.simple','Simple')],[12,tr('fig.compound','Compound')]].forEach(([v,label])=>{
      const b=document.createElement('button');
      b.className='pick-btn'+(state.custom.grid===v?' active':'');
      b.textContent=label;
      b.onclick=()=>{
        state.custom.grid=v;
        if(patBar>=patBars())patBar=0;buildPatternEditor();
        if(state.groove==='custom')liveChange();
        refreshSectionSummaries();
      };
      grow.appendChild(b);
    });
    gridify(grow);
  }
  const pen=document.getElementById('pat-pen-row');
  if(pen){
    pen.innerHTML='';
    [[1,tr('pen.ghost','Ghost')],[2,tr('pen.mid','Mid')],[3,tr('pen.accent','Accent')]].forEach(([v,label])=>{
      const b=document.createElement('button');
      b.className='pick-btn pen-btn'+((state.custom.pen||2)===v?' active':'');
      b.dataset.v=String(v);
      b.innerHTML='<span class="pen-dot"></span>'+label;
      b.onclick=()=>{state.custom.pen=v;buildPatternEditor();};
      pen.appendChild(b);
    });
    gridify(pen);
  }
  const brow=document.getElementById('pat-bar-row');
  if(brow){
    brow.style.display=bars>1?'':'none';
    brow.innerHTML='';
    for(let i=0;i<bars;i++){
      const b=document.createElement('button');
      b.className='pick-btn'+(patBar===i?' active':'');
      b.textContent=tr('pat.bar','Bar {n}',{n:i+1});
      b.onclick=()=>{patBar=i;buildPatternEditor();};
      brow.appendChild(b);
    }
    gridify(brow);
  }
  wireFold('pat-head','pat-body',()=>{buildPatternEditor();patInfo();});
  /* Any bar into the one you are editing, in either direction: bar three into
     bar one is as reasonable as bar one into bar three, and four bars are often
     three variations of one — but only when asked, since they are sometimes four
     different bars. */
  const cprow=document.getElementById('pat-copy-row');
  const cpline=document.getElementById('pat-copy-line');
  if(cprow&&cpline){
    cpline.style.display=patBars()>1?'':'none';
    cprow.innerHTML='';
    for(let i=0;i<patBars();i++){
      if(i===patBar)continue;
      const b=document.createElement('button');
      b.className='pick-btn';
      b.textContent=String(i+1);
      b.setAttribute('aria-label',tr('pat.copyAria','Copy bar {from} into bar {to}',{from:i+1,to:patBar+1}));
      b.onclick=()=>{
        const span=patBarSpan(), from=i*span, to=patBar*span;
        const taken=patHits().filter(h=>h[0]>=from&&h[0]<from+span)
          .map(h=>[h[0]-from+to,h[1],h[2]]);
        patPut(patHits().filter(h=>h[0]<to||h[0]>=to+span).concat(taken).sort((a,b)=>a[0]-b[0]));buildPatternEditor();refreshSectionSummaries();liveChange();
      };
      cprow.appendChild(b);
    }
    gridify(cprow);
  }
  const clr=document.getElementById('pat-clear');
  /* With more than one bar the plain Clear is the wrong size of tool: rewriting
     the fourth bar of a phrase meant wiping the three that were already right,
     or picking the hits out of it one at a time. The bar you are editing gets
     its own, and only when there is more than one bar to tell apart. */
  if(clr)clr.textContent=bars>1?tr('pat.clearAll','✕ Clear all'):tr('pat.clear','✕ Clear');
  if(clr&&!clr.dataset.wired){
    clr.dataset.wired='1';
    clr.onclick=()=>{
      patPut([]);buildPatternEditor();
      buildGrooveRow();refreshSectionSummaries();liveChange();
    };
  }
  const clrBar=document.getElementById('pat-clear-bar');
  if(clrBar){
    clrBar.style.display=bars>1?'':'none';
    clrBar.textContent=tr('pat.clearBar','✕ Clear bar {n}',{n:patBar+1});
    if(!clrBar.dataset.wired){
      clrBar.dataset.wired='1';
      clrBar.onclick=()=>{
        const span=patBarSpan(),de=patBar*span;
        patPut(patHits().filter(h=>h[0]<de||h[0]>=de+span));buildPatternEditor();
        buildGrooveRow();refreshSectionSummaries();liveChange();
      };
    }
  }
  const from=document.getElementById('pat-from');
  if(from&&(!from.options.length||from.dataset.lang!==LANG)){
    const liga=!from.options.length;
    from.innerHTML='';from.dataset.lang=LANG;
    from.appendChild(new Option(tr('pat.aStyle','a style'),''));
    Object.keys(GROOVES).forEach(k=>from.appendChild(new Option(grooveLabel(k),k)));
    if(liga)from.addEventListener('change',()=>{
      if(!from.value)return;
      /* It stays on what was chosen. Resetting to "a style" made the line read
         as though nothing had been done, when a whole pattern had just arrived
         — and left no way to see which one it came from. */
      patFromStyle(from.value);buildPatternEditor();
      setGroove('custom');
    });
  }

  grid.innerHTML='';
  const offset=patBar*patBarSpan();
  /* A finger needs about 24px. On a phone held upright sixteen cells cannot have
     that between them, so the bar is cut in half and stacked: two beats to a
     row, twice the width each. On anything wider the bar stays one line. */
  const room=(grid.parentElement?grid.parentElement.clientWidth:320)-36;
  /* A row breaks on a beat, never inside one. Splitting sixteen cells in half
     gives two beats a row and reads right; splitting twenty-eight in half gave
     three and a half, and the second row began mid-beat with the numbers under
     it lying about which beat that was. So the split is counted in beats and
     the cells follow. */
  const perBeat=patPerBeat(),beats=Math.max(1,Math.ceil(cells/perBeat));
  /* How many beats go on a row. Carl, 29-12-2026: "no tempo simples aparecem
     tipo 2 compassos e depois por baixo outros 2, e no tempo composto aparecem
     os compassos todos seguidos muito mais pequenino."

     He is right and it was worse than he said. The old line decided from the
     CELL count — room/cells<24 — and compound time has fewer cells to a bar,
     so it slipped under the threshold, stayed on one row, and ended up with
     the SMALLER circles, which is backwards. Measured at 303px of room:

        3 beats simple  12 cells  one row   21px      3 compound  9  one row 30px
        4 beats simple  16 cells  two rows  30px      4 compound 12  one row 21px
        7 beats simple  28 cells  two rows  15px      7 compound 21  two rows 21px

     Three different circle sizes, and whether it wrapped flipped about with no
     pattern anybody could learn.

     So the decision is taken from the BEATS and the room, and deliberately
     against the widest case — four cells to a beat, which is simple time —
     whatever the subdivision actually is. That is the whole trick: measuring
     both against simple time is what makes them come out the same shape, and
     compound then draws the same layout with fewer, bigger circles under the
     30px cap. 4/4 is two rows of two beats in both. Nothing is hidden and
     there is no gesture to discover.

     Where the room is there — sideways, a tablet, a desktop — the loop ends
     with every beat on one row, which is what a drum machine looks like. */
  const ALVO=28;                 // the smallest circle worth putting a finger on
  const GAP=4;                   // --s1, the gap between cells
  const PIOR=4;                  // cells to a beat in simple time
  const cabe=b=>{const n=b*PIOR;return (room-(n-1)*GAP)/n>=ALVO;};
  let rowBeats=beats;
  while(rowBeats>1&&!cabe(rowBeats))rowBeats--;
  /* and then balanced, so three rows of two and a row of one never happens
     where three rows of two and a half would have done. The rows are equal or
     differ by the last one alone. */
  rowBeats=Math.ceil(beats/Math.ceil(beats/rowBeats));
  const perRow=rowBeats*perBeat;
  const beatsPerRow=rowBeats;

  for(let start=0;start<cells;start+=perRow){
    const half=document.createElement('div');half.className='pat-half';
    const count=Math.min(perRow,cells-start);
    /* The lanes in a box of their own, so the ruler underneath is not one of
       them — and it says which beats it holds, so the rule that marks the beat
       knows whether the beat is in this row and where along it. */
    const lanes=document.createElement('div');lanes.className='pat-lanes';
    lanes.dataset.b0=String(start/perBeat);
    /* The row's width in beats, not what it happens to hold. A bar of seven
       ends on a row with one beat in it, and the rule that lights the beat
       being played is positioned as a fraction of this — told the row was one
       beat wide, it would have drawn that beat across the whole screen. */
    lanes.style.setProperty('--beat-n',String(beatsPerRow));
    PAT_VOICES.forEach(([voice,name])=>{
      const lane=document.createElement('div');lane.className='pat-lane';
      const label=document.createElement('div');label.className='pat-name';label.textContent=lab('patvoice',voice,name);
      const row=document.createElement('div');
      row.className='pat-cells';
      /* perRow and not count: every row is laid out to the same width, so a
         short last row keeps the column size of the ones above it and sits
         under them. Given its own count, 1fr would have shared the whole
         screen between the four cells of a lone beat and drawn them half as
         big again as the rest of the bar. */
      row.style.gridTemplateColumns='repeat('+perRow+',1fr)';
      for(let c=start;c<start+count;c++){
        const pos=offset+c*step;
        const cell=document.createElement('button');
        cell.className='pat-cell'+(c%perBeat===0?' beat':'');
        cell.dataset.v=String(patLevel(patAt(voice,pos)));
        cell.dataset.pos=String(pos);
        cell.dataset.voice=voice;
        cell.setAttribute('aria-label',tr('pat.cellAria','{name}, beat {beat}, cell {cell}',{name:mixLabel(voice),beat:Math.floor(c/perBeat)+1,cell:c%perBeat+1}));
          cell.onclick=()=>{
          patToggle(voice,pos);
          cell.dataset.v=String(patLevel(patAt(voice,pos)));
          if(state.groove!=='custom')setGroove('custom');
          else{refreshSectionSummaries();liveChange();}
          patInfo();
        };
        row.appendChild(cell);
      }
      lane.append(label,row);
      lanes.appendChild(lane);
    });
    half.appendChild(lanes);
    const ruler=document.createElement('div');ruler.className='pat-ruler';
    const spacer=document.createElement('div');
    const marks=document.createElement('div');
    marks.className='pat-ruler-cells';
    marks.style.gridTemplateColumns='repeat('+beatsPerRow+',1fr)';
    const firstBeat=Math.floor(start/patPerBeat())+1;
    for(let b=0;b<Math.ceil(count/patPerBeat());b++){
      const sp=document.createElement('span');sp.textContent=String(firstBeat+b);marks.appendChild(sp);
    }
    ruler.append(spacer,marks);
    half.appendChild(ruler);
    grid.appendChild(half);
  }
  patPintaRisco();
  patInfo();
}
/* Opening something taller than the screen used to leave you looking at where it
   used to be: the page grew downwards and the view stayed put. Whatever was
   opened is brought into view — its top to the top, if it does not already fit —
   after the layout has settled, since opening also re-shares the leftover room. */
/* Opening one thing moves everything: the leftover room is shared out again, and
   in Metro the whole screen can stop being centred. Aiming once, on a timer, was
   aiming at where the panel was about to stop being. So the target is remembered
   for a moment and re-aimed at whenever the layout is worked out again — the end
   of spreadPanels, which is the last thing to touch it — until it settles. */
let revealFor=null,revealUntil=0;
/* Set while the app itself opens something, as against a finger doing it.
   Bringing a panel into view is a courtesy to whoever just tapped it; doing the
   same because the rotation moved to a new family is the app taking the page
   away from someone in the middle of playing. Whether it is playing does not
   come into it — a panel you open yourself is still brought to you. */
let selfOpening=false;
function revealPanel(el){
  if(!el)return;
  if(selfOpening)return;
  revealFor=el;
  revealUntil=(performance&&performance.now?performance.now():Date.now())+1200;
  const sc0=document.getElementById('scroll-area');
  if(sc0&&!sc0.dataset.revealWired){       // a hand on the list wins over the chase
    sc0.dataset.revealWired='1';
    ['wheel','touchstart'].forEach(ev=>
      sc0.addEventListener(ev,()=>{revealFor=null;},{passive:true}));
  }
  bringRevealed();
  // the frame callback would be read as "put it there now"
  requestAnimationFrame(()=>requestAnimationFrame(()=>bringRevealed()));
  setTimeout(bringRevealed,180);
  setTimeout(bringRevealed,420);
  /* Two more, later, and the last one lands rather than glides. A phone that is
     still carrying momentum from the flick before the tap reports where the
     list WAS, not where it is going to stop, so the aim taken at the tap can be
     a long way out — and the panel ends up above the screen. These check after
     everything has stopped moving, and the last one puts it in place outright:
     being somewhere unexpected is worse than not being animated. */
  setTimeout(bringRevealed,700);
  setTimeout(()=>bringRevealed(true),1050);
}
function bringRevealed(agora){
  const el=revealFor;
  if(!el)return;
  const now=(performance&&performance.now?performance.now():Date.now());
  if(now>revealUntil){revealFor=null;return;}
  const sc=document.getElementById('scroll-area');
  if(!sc)return;
  /* Some sections come in pairs — Scale's list and Free's, Scale's range and
     Free's — and opening one opens the other so the layout does not change under
     you when switching mode. The twin belonging to the other mode is not on the
     screen, and an element that is not laid out measures as a zero box at the
     origin: chasing it drags the view to the top, which is what it did. */
  if(!el.getClientRects().length)return;
  /* Measured without whatever room the last reveal borrowed, or the borrowing
     compounds. */
  sc.style.paddingBottom='';
  const r=el.getBoundingClientRect(),v=sc.getBoundingClientRect();
  /* What is actually on the screen, not what is laid out: on a phone the
     browser's own bar sits over the foot of the page, so a panel can measure as
     inside the scrolling area and still be half under the toolbar. */
  const janela=window.visualViewport?window.visualViewport.height:window.innerHeight;
  const fundo=Math.min(v.bottom,janela);
  const alto=Math.max(80,fundo-v.top);
  /* Opened, a panel goes to the middle of what can be seen — not merely inside
     it. "Inside" left a panel sitting low on the screen whenever it happened to
     open there, which reads as having to hunt for it; the middle is the same
     place every time. A panel taller than the window cannot be centred, so it
     goes to the top and continues below, which is the only sensible answer. */
  const folga=alto-r.height;
  const desvio=folga>0?(r.top-v.top)-folga/2:(r.top-v.top)-8;
  const smooth=!agora&&(!window.matchMedia||!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const top=Math.max(0,sc.scrollTop+desvio);
  /* The panels at the foot of the list could not reach the middle: there is
     nothing under them to scroll up into view, so the list stopped short and
     they stayed low on the screen — which is where he was having to go looking
     for them. The list is given exactly the room it is missing, no more, and it
     is given back the moment a panel that does not need it is opened. */
  const podeRolar=Math.max(0,sc.scrollHeight-sc.clientHeight);
  if(top>podeRolar)sc.style.paddingBottom=(top-podeRolar)+'px';
  if(Math.abs(top-sc.scrollTop)>=1){
    if(sc.scrollTo)sc.scrollTo({top,behavior:smooth?'smooth':'auto'});
    else sc.scrollTop=top;
  }
  /* And where the app has given up its frame — a short screen, where the page
     itself is what scrolls — the list does not scroll at all and none of the
     above moves anything. Whatever is left over is asked of the page. */
  requestAnimationFrame(()=>{
    if(revealFor!==el)return;
    const rr=el.getBoundingClientRect();
    const jan=window.visualViewport?window.visualViewport.height:window.innerHeight;
    const sobra=jan-rr.height;
    const querTop=sobra>0?sobra/2:8;
    const delta=rr.top-querTop;
    const doc=document.scrollingElement||document.documentElement;
    if(Math.abs(delta)<12)return;
    if(doc.scrollHeight<=jan+2)return;                 // the page cannot scroll
    if(window.scrollBy)window.scrollBy({top:delta,behavior:smooth?'smooth':'auto'});
    else doc.scrollTop+=delta;
  });
}

/* Three groups fold inside the metronome — the pattern, the mixer and the
   subdivision — and they all fold the same way. */
function foldOpen(id){
  const b=document.getElementById(id);
  return !!(b&&!b.hidden);
}
function setFold(headId,bodyId,on,after){
  const body=document.getElementById(bodyId),head=document.getElementById(headId);
  if(!body||!head)return;
  body.hidden=!on;
  head.setAttribute('aria-expanded',String(!!on));
  if(on&&after)after();
  spreadPanelsSoon();
  if(on)revealPanel(head.parentElement||head);
}
function wireFold(headId,bodyId,after){
  const head=document.getElementById(headId);
  if(!head||head.dataset.wired)return;
  head.dataset.wired='1';
  const toggle=()=>setFold(headId,bodyId,!foldOpen(bodyId),after);
  head.onclick=toggle;
  head.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}};
}
function patInfo(){
  const el=document.getElementById('pat-info');
  if(!el)return;
  const n=patHits().length;
  const bars=patBars();
  const where=tr('pat.loops',{one:'loops {n} bar',other:'loops {n} bars'},{n:bars})
    +(bars>1?tr('pat.editing',', editing bar {n}',{n:patBar+1}):'');
  const aviso='';
  el.textContent=(n
    ? where+' · '+tr('pat.hits',{one:'{n} hit',other:'{n} hits'},{n:n})
      +' · '+tr('pat.tapWrites','tap writes at the level above, tap again to clear')
    : where+' \u2014 '+tr('pat.empty','pick a level and tap the grid, or start from a style'))+aviso;
  paintMixUsed();      // a voice written in just now must become movable
  /* Writing the first hit into an empty pattern is the moment it starts
     playing, so it is also the moment the subdivision stops meaning anything —
     and nothing was asking that question again after an edit. */
  updateSupersededControls();
  const soa=n,compassos=bars;
  const sum=document.getElementById('pat-sum');
  if(sum)sum.textContent=soa
    ? '· '+tr('pat.hits',{one:'{n} hit',other:'{n} hits'},{n:soa})+', '
      +tr('pat.bars',{one:'{n} bar',other:'{n} bars'},{n:compassos})
    : '· '+tr('pat.emptySum','empty');
}
/* ---------- saved exercises ----------
   A saved exercise is the practice, not the app: what is being played, how it
   moves, and what it is played against. Deliberately NOT the volume, the
   theme, the language, the note names or the tuner — those are how you happen
   to be listening today, and a exercise from last week has no business
   changing them.

   Every field is copied out by name rather than the whole state being cloned.
   That is the point: a preset written today has to survive the app growing new
   state, and it does so by carrying only what this list says. Anything not
   here is simply not part of an exercise. */
const EX_KEYS=[
  'mode','root','rootOct','rootOctWanted','scaleGroup','scaleName',
  'chordGroup','chordName','span','spanWanted','direction','startDeg',
  'seqPattern','arpTop','repeatTurn','bothWays',
  'blueNotes','freeRoot','freeSpan','freeSpanWanted','freeDirection','freeTop',
  'timbre','droneTimbre','seqTimbre','bpm','sig','noteLen','subdiv','clickVol','clickSound',
  'alignPasses','clickFollowsFigure','countBars','countWhen','groove','kit',
  'density','balladHat','metroInDrone','accentsTouched',
];
// the ones that are objects and have to be copied rather than referenced
const EX_DEEP=['droneSelected','freeSelected','accents','mix','poly','custom','practice','seqCustom'];
/* Measured rather than guessed: an exercise is 1.2 KB, a loaded one with a
   study list and a four-bar pattern 1.8, and the drawer they go in holds tens
   of megabytes — the samples and the language packs live somewhere else and do
   not compete. Two hundred of each is a term's worth and still under half a
   megabyte; the number is here to stop a runaway loop filling the drawer, not
   to ration a teacher. */
const EX_MAX=200;
let exercises=[];

/* What an exercise looks like before anything has been chosen, which is what
   makes one small enough to travel: a shared exercise carries only the fields
   that differ from this, and is laid back over it on the way in, so a field
   that was never mentioned arrives at its default rather than at whatever the
   person receiving it happened to be doing.

   Filled at the end of init rather than here. Two of these fields do not exist
   until the app has been built — the per-beat accents are written by
   buildBeats, and the two polyrhythm layers by buildPolyBeats — and taken too
   early this held an empty array where the default is four beats, which is 120
   bytes of "default" in every exercise ever sent. Nothing the app restores
   from a previous launch is part of the practice, so init is early enough. */
const EX_FRESH={};
function fixaExFresh(){
  EX_KEYS.forEach(k=>{EX_FRESH[k]=state[k];});
  EX_DEEP.forEach(k=>{try{EX_FRESH[k]=JSON.parse(JSON.stringify(state[k]));}catch(e){}});
}

/* An exercise is where it starts, not where it happens to be. Run the modes
   from C ionian, stop on E phrygian, save: what you meant to keep is C ionian.
   Three things walk away from their starting point while an exercise runs — the
   tonic under the modes, the tonic under the cycle of fourths, and the tempo
   under a tempo change — and each of them already remembers where it set off
   from, because each already has to go back there. Saving reads those rather
   than the live values. Everything else is either not moved by playing, or is
   an index that is put back to the top on opening. */
function exerciseStart(){
  const out={};
  const P=state.practice;
  if(modesRunOn()&&modesHome){
    out.root=modesHome.root;out.scaleGroup=modesHome.group;out.scaleName=modesHome.name;
  } else if(P.rootMove==='fourths'&&keyHome){
    out.root=keyHome;
  }
  if(P.tempoMode!=='off'&&P.rampFrom!=null)out.bpm=P.rampFrom;
  return out;
}
function snapshotExercise(){
  sincronizaLista();
  const out={};
  EX_KEYS.forEach(k=>{out[k]=state[k];});
  EX_DEEP.forEach(k=>{try{out[k]=JSON.parse(JSON.stringify(state[k]));}catch(e){}});
  Object.assign(out,exerciseStart());
  // the beginning is what a saved tempo change runs from, next time too
  if(out.practice)out.practice.rampFrom=null;
  return out;
}
/* Read back defensively, one field at a time, against what the app has now.
   A saved exercise is data from another day: it may name a scale that has been
   renamed, an octave out of range, a groove that no longer exists. Every value
   is checked against the live tables and dropped if it does not fit, so a bad
   preset costs you that field rather than the app. */
function applyExercise(x){
  if(!x||typeof x!=='object')return false;
  const num=(v,lo,hi)=>{const n=Number(v);return isFinite(n)&&n>=lo&&n<=hi?n:null;};
  const oneOf=(v,list)=>list.indexOf(v)>=0?v:null;
  const set=(k,v)=>{if(v!==null&&v!==undefined)state[k]=v;};

  if(state.playing){state.playing=false;setPlayUI(false);stopPlayback();}

  set('mode',oneOf(x.mode,['drone','scale','arpeggio','free','metro','tuner','ear']));
  set('root',oneOf(x.root,NOTES));
  set('rootOct',num(x.rootOct,OCT_MIN,OCT_MAX));
  set('rootOctWanted',num(x.rootOctWanted,OCT_MIN,OCT_MAX));
  if(x.scaleGroup&&SCALES[x.scaleGroup]&&SCALES[x.scaleGroup][x.scaleName]){
    state.scaleGroup=x.scaleGroup;state.scaleName=x.scaleName;
  } else {state.scaleGroup=null;state.scaleName=null;}
  if(x.chordGroup&&CHORDS[x.chordGroup]&&CHORDS[x.chordGroup][x.chordName]){
    state.chordGroup=x.chordGroup;state.chordName=x.chordName;
  } else {state.chordGroup=null;state.chordName=null;}
  set('span',num(x.span,1,4));set('spanWanted',num(x.spanWanted,1,4));
  set('direction',oneOf(x.direction,DIRECTIONS.map(d=>d.k)));
  set('startDeg',num(x.startDeg,0,11));
  set('seqPattern',oneOf(x.seqPattern,SEQ_PATTERNS.map(p=>p.k)));
  state.blueNotes=!!x.blueNotes;
  state.arpTop=x.arpTop!==false;
  state.repeatTurn=!!x.repeatTurn;
  state.bothWays=!!x.bothWays;
  state.seqCustom=Array.isArray(x.seqCustom)
    ? x.seqCustom.filter(v=>Number.isInteger(v)&&v>=0&&v<24).slice(0,16) : [];
  set('freeRoot',oneOf(x.freeRoot,NOTES));
  set('freeSpan',num(x.freeSpan,1,4));set('freeSpanWanted',num(x.freeSpanWanted,1,4));
  set('freeDirection',oneOf(x.freeDirection,DIRECTIONS.map(d=>d.k)));
  state.freeTop=x.freeTop!==false;
  const timbres=TIMBRES.map(t=>t.k);
  set('timbre',oneOf(x.timbre,timbres));
  set('droneTimbre',oneOf(x.droneTimbre,timbres));
  set('seqTimbre',oneOf(x.seqTimbre,timbres));
  set('bpm',num(x.bpm,BPM_MIN,BPM_MAX));
  /* How loud the click is belongs to the exercise: a drone you tune against
     wants it under the note, and a groove at 40 wants it up. The room's own
     volume stays out — that is where you are, not what you are practising. */
  set('clickVol',num(x.clickVol,0,1));
  set('clickSound',oneOf(x.clickSound,CLICK_VOICES));
  set('sig',num(x.sig,1,16));
  /* A note lasts its figure, always: the choice that said otherwise is gone, so
     an exercise saved while it was there plays the way it reads. */
  set('noteLen','sub');
  set('subdiv',oneOf(x.subdiv,SUBDIVS.map(d=>d.k)));
  state.alignPasses=!!x.alignPasses;
  state.clickFollowsFigure=x.clickFollowsFigure!==false;
  set('countBars',num(x.countBars,0,COUNT_MAX));
  set('countWhen',oneOf(x.countWhen,['off','round','key','change']));
  /* Click and Custom are what the accompaniment can be as much as any written
     style is, and neither is in the table of styles — so an exercise saved with
     a pattern of your own came back with the plain click and the pattern
     sitting there unplayed, and one saved on the click set nothing at all. */
  set('groove',oneOf(x.groove,['click','custom'].concat(Object.keys(GROOVES))));
  set('kit',oneOf(x.kit,['recorded','machine']));
  set('density',oneOf(x.density,['light','normal','busy']));
  state.balladHat=!!x.balladHat;
  state.metroInDrone=!!x.metroInDrone;
  state.accentsTouched=!!x.accentsTouched;

  // the notes picked in Drone and in Free: pitch class -> octave
  const notes=o=>{
    const out={};
    if(o&&typeof o==='object')Object.keys(o).forEach(k=>{
      const v=num(o[k],OCT_MIN,OCT_MAX);
      if(NOTES.indexOf(k)>=0&&v!==null)out[k]=v;
    });
    return out;
  };
  state.droneSelected=notes(x.droneSelected);
  state.freeSelected=notes(x.freeSelected);

  if(Array.isArray(x.accents))
    state.accents=x.accents.slice(0,16).map(a=>oneOf(a,['low','high','off'])||'high');
  if(x.mix&&typeof x.mix==='object')Object.keys(state.mix).forEach(k=>{
    const v=num(x.mix[k],0,1.5); if(v!==null)state.mix[k]=v;
  });
  if(x.poly&&typeof x.poly==='object'){
    state.poly.on=!!x.poly.on;state.poly.touched=!!x.poly.touched;
    const a=num(x.poly.a,2,16),b=num(x.poly.b,2,16);
    if(a)state.poly.a=a; if(b)state.poly.b=b;
    state.poly.notesFollow=oneOf(x.poly.notesFollow,['a','b','alt'])||'a';
    ['accA','accB'].forEach(k=>{
      if(Array.isArray(x.poly[k]))
        state.poly[k]=x.poly[k].slice(0,16).map(v=>oneOf(v,['low','high','off'])||'high');
    });
  }
  if(x.custom&&(Array.isArray(x.custom.hits)||Array.isArray(x.custom.h16)||Array.isArray(x.custom.h12))){
    patLoadInto(state.custom,x.custom);
    state.custom.grid=x.custom.grid===12?12:16;
  }
  const p=x.practice;
  if(p&&typeof p==='object'){
    state.practice.rootMove=oneOf(p.rootMove,ROOT_MOVES.map(m=>m.k))||'stay';
    state.practice.repeat=oneOf(p.repeat,REPEATS.map(m=>m.k))||'loop';
    state.practice.modesTour=(p.modesTour==='oneway')?'oneway':'back';
    state.practice.useList=!!p.useList;
    state.practice.list=Array.isArray(p.list)?p.list.filter(it=>
      it&&((it.kind==='chord'&&CHORDS[it.group]&&CHORDS[it.group][it.name])||
           (it.kind!=='chord'&&SCALES[it.group]&&SCALES[it.group][it.name]))
    ).slice(0,64).map(it=>({kind:it.kind==='chord'?'chord':'scale',group:it.group,name:it.name,
                            dir:ITEM_DIRS.indexOf(it.dir)>=0?it.dir:undefined})):[];
    state.practice.useSubdivList=!!p.useSubdivList;
    state.practice.subdivList=Array.isArray(p.subdivList)
      ? p.subdivList.filter(k=>SUBDIVS.some(d=>d.k===k)).slice(0,8) : [];
    state.practice.subdivDir=oneOf(p.subdivDir,SUBDIV_DIRS.map(d=>d.k))||'up';
    const fb=num(p.followBars,1,FOLLOW_BARS_MAX); state.practice.followBars=fb||1;
    state.practice.tempoMode=oneOf(p.tempoMode,['off','up','down','ramp'])||'off';
    const st=num(p.tempoStep,1,TEMPO_STEP_MAX); if(st)state.practice.tempoStep=st;
    state.practice.tempoEvery=(p.tempoEvery==='pass')?'pass':(num(p.tempoEvery,1,30)||'pass');
    const rt=num(p.rampTo,BPM_MIN,BPM_MAX); if(rt)state.practice.rampTo=rt;
    const rm=num(p.rampMinutes,1,60); if(rm)state.practice.rampMinutes=rm;
    state.practice.rampFrom=null;
    const pc=num(p.passCount,1,PASS_MAX); if(pc)state.practice.passCount=pc;
    state.practice.passUnit=oneOf(p.passUnit,['bar','beat'])||'bar';
    /* The silences were being written into every saved exercise and read back
       out of none of them: a whole field of the exercise saved and then
       ignored on the way in. */
    state.practice.gapMode=oneOf(p.gapMode,['off','light','normal','heavy'])||'off';
    const gm=num(p.gapMinutes,0,60); if(gm!==null)state.practice.gapMinutes=gm;
    state.practice.gapKeepOne=p.gapKeepOne!==false;
  }
  state.listKind=null;studyIdx=0;subdivIdx=0;passesDone=0;
  if(listLinked()){listaComum=clonar(state.practice.list||[]);usoComum=!!state.practice.useList;}
  if(activeList().length)applyListItem(activeList()[0]);
  /* An exercise carries a whole mode, so what it carries becomes that mode's —
     otherwise the mode it lands in would hand back its own the moment anything
     redrew. */
  if(METRO_FRESH)metroKeep(state.mode);
  markModesHome();          // this key and this mode are where it sets off from
  return true;
}

/* ---------- folders ----------
   A term's worth of exercises is a drawer you have to dig through, and the app
   is opened between one student and the next. So: folders, as deep as you like.

   They are kept beside the exercises rather than derived from them, because a
   folder has to exist before there is anything in it — you make it, then you
   save into it. An exercise carries the path it sits in, and one that carries
   none sits at the top, which is where everything saved until now is.

   Where you are standing is not remembered between launches; you always open at
   the top, as with everything else. */
/* The cross beside a name is one slip of a thumb from a term's work, and it
   does not ask. So it is not there until you say that deleting is what you came
   to do — and while it is on, the switch wears the colour, because a list whose
   rows delete is not the list you were reading a moment ago. */
let apagaEx=false,apagaPat=false;
function botaoApagar(ligado,acender){
  const b=document.createElement('button');
  b.type='button';b.className='ex-del-mode'+(ligado?' on':'');
  // Select, not Delete: the word is what you are about to do — choose which
  // rows the cross applies to — and nobody should have to read a warning to
  // find out that tapping it is safe. The ✕ says the rest.
  b.textContent=ligado?tr('ex.doneDeleting','Done'):tr('ex.pickToDelete','✕ Select');
  b.onclick=acender;
  return b;
}
/* A drawer for each mode. Preparing a term's work fills this up, and hunting
   through everything you have ever saved to find the two scales you wrote in
   Free is not looking for an exercise — it is looking for a needle. What you
   saved in a mode is what that mode shows, and the folders go with it: shared
   folders would only move the same pile one level up.

   An exercise already carries the mode it was saved from, so nothing had to be
   written into the file for this; the folders now say which drawer they are in.
   A grouped rotation saved in Scale is a Scale exercise, and stays out of
   Arpeggio's drawer. */
let exFolders={};        // mode -> paths, each an array of names
let exPath=[];           // the folder you are standing in
let exMoving=null;       // the exercise in hand, while it is being moved
const mesmoCaminho=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const dentroDe=(p,base)=>p.length>=base.length&&base.every((v,i)=>p[i]===v);
const caminhoDe=e=>Array.isArray(e&&e.f)?e.f:[];
const EX_MODOS=['drone','scale','arpeggio','free','metro','tuner','ear'];
const modoDe=e=>{const m=e&&e.s&&e.s.mode;return EX_MODOS.indexOf(m)>=0?m:'scale';};
function pastasDoModo(){return exFolders[state.mode]||(exFolders[state.mode]=[]);}
function exercisesDoModo(){return exercises.filter(e=>modoDe(e)===state.mode);}
function readFolders(){
  const bom=p=>Array.isArray(p)&&p.length&&p.length<=8&&p.every(n=>typeof n==='string'&&n.trim());
  exFolders={};
  try{
    const raw=localStorage.getItem('scaletune-studio-ex-folders');
    const a=raw?JSON.parse(raw):null;
    if(Array.isArray(a)){
      /* The shape from before the drawers were split. A folder that holds
         something goes to the drawers of what it holds; an empty one has no way
         of saying where it belongs, so it is offered in all of them rather than
         quietly dropped. */
      a.filter(bom).slice(0,200).forEach(p=>{
        const donos=[...new Set(exercises.filter(e=>dentroDe(caminhoDe(e),p)).map(modoDe))];
        (donos.length?donos:EX_MODOS).forEach(m=>{
          const lista=exFolders[m]=exFolders[m]||[];
          /* Every folder above it as well: a subfolder whose parent is missing
             from this drawer cannot be walked to, and would sit in the store
             for ever without ever being drawn. */
          for(let i=1;i<=p.length;i++){
            const sub=p.slice(0,i);
            if(!lista.some(f=>mesmoCaminho(f,sub)))lista.push(sub);
          }
        });
      });
    } else if(a&&typeof a==='object'){
      EX_MODOS.forEach(m=>{
        exFolders[m]=Array.isArray(a[m])?a[m].filter(bom).slice(0,200):[];
      });
    }
  }catch(e){exFolders={};}
  /* An exercise sitting in a folder that is not on its drawer's list would be
     unreachable — nothing would draw the way in to it. Every path an exercise
     names is a folder, and so is every folder above it. */
  exercises.forEach(e=>{
    const m=modoDe(e),p=caminhoDe(e);
    const lista=exFolders[m]=exFolders[m]||[];
    for(let i=1;i<=p.length;i++){
      const sub=p.slice(0,i);
      if(!lista.some(f=>mesmoCaminho(f,sub)))lista.push(sub);
    }
  });
}
function writeFolders(){
  try{localStorage.setItem('scaletune-studio-ex-folders',JSON.stringify(exFolders));return true;}
  catch(e){setStatus(tr('ex.full','There is no room to save that.'));return false;}
}
// the folders directly inside a path, by name, in the order they were made
function pastasEm(p){
  return pastasDoModo().filter(f=>f.length===p.length+1&&dentroDe(f,p)).map(f=>f[f.length-1]);
}
// how much is under a folder, at any depth: what it is worth opening for
function contaSob(p){
  return exercisesDoModo().filter(e=>dentroDe(caminhoDe(e),p)).length;
}
function subPastas(p){return pastasDoModo().filter(f=>f.length>p.length&&dentroDe(f,p)).length;}
function exGo(p){exPath=p.slice();buildExercises();}
function newFolder(){
  const field=document.getElementById('ex-name');
  const nome=(field.value||'').trim().slice(0,40);
  if(!nome){field.focus();setStatus(tr('ex.folderNeedName','Name the folder first.'));return;}
  if(exPath.length>=8){setStatus(tr('ex.tooDeep','That is deep enough.'));return;}
  const caminho=exPath.concat([nome]);
  if(pastasDoModo().some(f=>mesmoCaminho(f,caminho))||
     pastasEm(exPath).some(n=>n.toLowerCase()===nome.toLowerCase())){
    setStatus(tr('ex.folderExists','There is already a folder called that here.'));
    setTimeout(()=>setStatus(''),2200);return;
  }
  pastasDoModo().push(caminho);
  if(!writeFolders())return;
  field.value='';field.blur();
  exGo(caminho);          // you made it to put something in it
  setStatus(tr('ex.folderMade','Made "{n}". What you save now goes in here.',{n:nome}));
  setTimeout(()=>setStatus(''),2600);
}
/* A folder is deleted only when it is empty. Emptying it first is one more
   step; taking a term's work with one tap is not a step you can undo. */
function deleteFolder(nome){
  const caminho=exPath.concat([nome]);
  if(contaSob(caminho)||subPastas(caminho)){
    setStatus(tr('ex.folderFull','"{n}" still has things in it.',{n:nome}));
    setTimeout(()=>setStatus(''),2600);return;
  }
  exFolders[state.mode]=pastasDoModo().filter(f=>!mesmoCaminho(f,caminho));
  writeFolders();buildExercises();
  setStatus(tr('ex.folderGone','Deleted "{n}".',{n:nome}));
  setTimeout(()=>setStatus(''),1800);
}
/* Moving one: pick it up here, walk to where it belongs, put it down. The same
   two taps and no dragging that the study list uses, for the same reason. */
function moveStart(i){exMoving=exercises[i]||null;buildExercises();}
function moveCancel(){exMoving=null;buildExercises();}
function moveHere(){
  if(!exMoving)return;
  const nome=exMoving.n;
  // a name is only itself within one folder, so a clash is a replacement
  const at=exercises.findIndex(e=>e!==exMoving&&modoDe(e)===state.mode&&
                                  mesmoCaminho(caminhoDe(e),exPath)&&
                                  e.n.toLowerCase()===nome.toLowerCase());
  if(at>=0)exercises.splice(at,1);
  exMoving.f=exPath.slice();
  exMoving=null;
  writeExercises();buildExercises();
  setStatus(tr('ex.moved','"{n}" is now in {p}.',{n:nome,p:ondeEstou()}));
  setTimeout(()=>setStatus(''),2200);
}
function ondeEstou(){return exPath.length?exPath.join(' / '):tr('sec.exercises','Exercises');}

function readExercises(){
  try{
    const raw=localStorage.getItem('scaletune-studio-exercises');
    const a=raw?JSON.parse(raw):[];
    exercises=Array.isArray(a)?a.filter(e=>e&&typeof e.n==='string'&&e.s).slice(0,EX_MAX):[];
  }catch(e){exercises=[];}
  // an exercise saved before there were folders has no path, and the top is
  // exactly where it was
  exercises.forEach(e=>{if(!Array.isArray(e.f))e.f=[];});
  readFolders();
}
function writeExercises(){
  try{localStorage.setItem('scaletune-studio-exercises',JSON.stringify(exercises));return true;}
  catch(e){setStatus(tr('ex.full','There is no room to save that.'));return false;}
}
/* The name is the identity: saving over a name you already have replaces it,
   which is how you correct an exercise without collecting near-duplicates. */
/* Saving over a name used to replace it there and then, and there is no way
   back from that — the old one is gone. Worse, opening an exercise leaves its
   name in the field, so the next Save was aimed at it without anyone saying so.
   Two things: replacing is asked for, in the same two-tap shape the ✕ uses; and
   a save lets go of the name, so the button cannot be pressed twice by mistake
   at something you did not mean to hit. */
let saveArmado=0,saveArmadoNome='';
function saveArmadoPara(nome){
  return saveArmado&&Date.now()<saveArmado&&saveArmadoNome===nome.toLowerCase();
}
function desarmaGuardar(){
  if(!saveArmado)return;
  saveArmado=0;saveArmadoNome='';
  buildExercises();buildPatternList();
}
function saveExercise(){
  const field=document.getElementById('ex-name');
  const name=(field.value||'').trim().slice(0,40);
  if(!name){field.focus();setStatus(tr('ex.needName','Give it a name first.'));return;}
  const at=exercises.findIndex(e=>e.n.toLowerCase()===name.toLowerCase()&&
                                  modoDe(e)===state.mode&&
                                  mesmoCaminho(caminhoDe(e),exPath));
  /* Full means full. Truncating the list would have thrown away the oldest one
     to make room for this one, without saying so — losing work quietly is worse
     than refusing to take it. */
  if(at<0&&exercises.length>=EX_MAX){
    setStatus(tr('ex.tooMany','{n} is as many as fit. Delete one first.',{n:EX_MAX}));
    setTimeout(()=>setStatus(''),3000);
    return;
  }
  if(at>=0&&!saveArmadoPara(name)){
    saveArmado=Date.now()+5000;saveArmadoNome=name.toLowerCase();
    buildExercises();
    setStatus(tr('ex.askReplace','"{n}" is already here. Save again to write over it.',{n:name}));
    setTimeout(()=>{if(saveArmado&&Date.now()>=saveArmado){desarmaGuardar();setStatus('');}},5100);
    return;
  }
  saveArmado=0;saveArmadoNome='';
  const entry={n:name,v:1,f:exPath.slice(),s:snapshotExercise()};
  if(at>=0)exercises[at]=entry; else exercises.unshift(entry);
  if(!writeExercises())return;
  field.value='';field.blur();
  buildExercises();
  setStatus(at>=0?tr('ex.replaced','Replaced "{n}".',{n:name})
                 :tr('ex.saved','Saved as "{n}".',{n:name}));
  setTimeout(()=>setStatus(''),2000);
}
function loadExercise(i){
  const e=exercises[i];if(!e)return;
  if(!applyExercise(e.s))return;
  document.getElementById('ex-name').value=e.n;
  rebuildEverything();
  /* Taking one off the shelf is the end of being in the drawer: what you want
     next is the mode it opened, with Start under your thumb. */
  if(pastaAberta)fechaPasta();
  setStatus(tr('ex.loaded','Opened "{n}".',{n:e.n}));
  setTimeout(()=>setStatus(''),2000);
}
function deleteExercise(i){
  const e=exercises[i];if(!e)return;
  exercises.splice(i,1);
  writeExercises();buildExercises();
  setStatus(tr('ex.deleted','Deleted "{n}".',{n:e.n}));
  setTimeout(()=>setStatus(''),1800);
}
/* ---------- giving an exercise away ----------
   A teacher prepares the week's work on one phone and the students have to end
   up with it on theirs. Everything else here works with no network, no account
   and no server, and this is not going to be the one thing that does not: an
   exercise is small enough to be the message itself.

   Measured rather than guessed: the whole snapshot is 1423 bytes of JSON, but
   nearly all of it is the app's own defaults. Carrying only what differs from
   EX_FRESH, a scale exercise — the key, the scale, two octaves, up and down,
   84, a bar of count-in — is eight fields and 126 bytes. That is a link you
   can send in a chat and a code short enough to read out.

   Two doors, one payload. The link is for a tap. The code is for where a link
   cannot land: on an iPhone, an app kept on the home screen does not share
   what it has stored with Safari, so a link opened from a message can arrive
   in the wrong one of the two. A pasted code goes where the person pasting it
   is standing, which is always the right place.

   None of this is code and none of it is trusted. What arrives is data, laid
   over the defaults and then read by applyExercise, which checks every field
   against the live tables — so the worst a bad share can do is cost a field. */
const SHARE_V=1,SHARE_TAG='ST1';
const SHARE_MAX=20000;      // a pasted code is a message, not a file

function b64url(txt){
  const by=new TextEncoder().encode(txt);
  let bin='';by.forEach(b=>{bin+=String.fromCharCode(b);});
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function deB64url(txt){
  let s=txt.replace(/-/g,'+').replace(/_/g,'/');
  while(s.length%4)s+='=';
  const bin=atob(s),by=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)by[i]=bin.charCodeAt(i);
  return new TextDecoder().decode(by);
}
/* The mode is carried whatever it is. It is the one field that is not a
   setting but an address — it says which drawer the exercise belongs in — and
   a drone exercise, being the default, would otherwise travel without it. */
function codigoDeEx(e){
  const s=(e&&e.s)||{},magro={};
  Object.keys(s).forEach(k=>{
    if(k==='mode')return;
    let igual;
    try{igual=JSON.stringify(s[k])===JSON.stringify(EX_FRESH[k]);}catch(err){igual=false;}
    if(!igual)magro[k]=s[k];
  });
  const carga={v:SHARE_V,n:e.n,m:s.mode,s:magro};
  if(e.f&&e.f.length)carga.f=e.f.slice();
  return b64url(JSON.stringify(carga));
}
function linkDeEx(e){
  return location.origin+location.pathname+'#x='+codigoDeEx(e);
}
/* Written out with a tag in front of it, so that what is pasted into a message
   is recognisable as something rather than as a wall of characters — and read
   back with or without it, and with or without the link it may be wrapped in,
   because what gets pasted is whatever the person had in hand. */
function textoDeEx(e){return SHARE_TAG+'-'+codigoDeEx(e);}
function leCodigo(txt){
  if(!txt)return null;
  let t=String(txt).trim().replace(/\s+/g,'');
  if(!t||t.length>SHARE_MAX)return null;
  const at=t.lastIndexOf('#x=');
  if(at>=0)t=t.slice(at+3);
  if(t.slice(0,SHARE_TAG.length+1).toUpperCase()===SHARE_TAG+'-')t=t.slice(SHARE_TAG.length+1);
  t=t.replace(/[^A-Za-z0-9\-_]/g,'');
  if(!t)return null;
  let o;
  try{o=JSON.parse(deB64url(t));}catch(err){return null;}
  if(!o||typeof o!=='object'||o.v!==SHARE_V)return null;
  const nome=typeof o.n==='string'?o.n.trim().slice(0,40):'';
  if(!nome||!o.s||typeof o.s!=='object')return null;
  const cheio={};
  EX_KEYS.forEach(k=>{cheio[k]=EX_FRESH[k];});
  EX_DEEP.forEach(k=>{try{cheio[k]=JSON.parse(JSON.stringify(EX_FRESH[k]));}catch(err){}});
  Object.keys(o.s).forEach(k=>{if(k in cheio)cheio[k]=o.s[k];});
  cheio.mode=EX_MODOS.indexOf(o.m)>=0?o.m:'scale';
  const f=Array.isArray(o.f)
    ? o.f.filter(n=>typeof n==='string'&&n.trim()).map(n=>n.trim().slice(0,40)).slice(0,8)
    : [];
  return {n:nome,v:1,f,s:cheio};
}
/* The folder it was prepared in travels with it, so a week's work arrives as a
   week's work and not as eight loose names at the top of the drawer. Every
   folder above it as well: one whose parent is missing cannot be walked to. */
function garantePasta(modo,p){
  if(!p.length)return;
  const lista=exFolders[modo]=exFolders[modo]||[];
  for(let i=1;i<=p.length;i++){
    const sub=p.slice(0,i);
    if(!lista.some(f=>mesmoCaminho(f,sub)))lista.push(sub);
  }
  writeFolders();
}
function importaEx(txt){
  const nova=leCodigo(txt);
  if(!nova){
    setStatus(tr('ex.badCode','That is not a ScaleTune exercise.'));
    setTimeout(()=>setStatus(''),3000);
    return false;
  }
  if(exercises.length>=EX_MAX){
    setStatus(tr('ex.tooMany','{n} is as many as fit. Delete one first.',{n:EX_MAX}));
    setTimeout(()=>setStatus(''),3000);
    return false;
  }
  /* A name already taken is not a reason to lose either of them: what arrives
     from somebody else never writes over what you have. Saving over a name is
     a thing you do on purpose, and this was not. */
  const modo=modoDe(nova);
  const tomado=n=>exercises.some(e=>e.n.toLowerCase()===n.toLowerCase()&&
                   modoDe(e)===modo&&mesmoCaminho(caminhoDe(e),nova.f));
  if(tomado(nova.n)){
    const base=nova.n.slice(0,36);
    let n=2;while(n<100&&tomado(base+' '+n))n++;
    nova.n=base+' '+n;
  }
  garantePasta(modo,nova.f);
  exercises.unshift(nova);
  if(!writeExercises())return false;
  exGetAberto=false;exSharing=null;
  /* It opens, because it was asked for. Filing it away and leaving the app as
     it was would mean whoever tapped the link has to go and find the thing
     they just tapped. */
  if(applyExercise(nova.s)){
    rebuildEverything();
    if(pastaAberta)fechaPasta();
    /* Arriving from a link lands on the six modes, because that is where the
       app always opens. Walk in: somebody who tapped what a teacher sent them
       should be looking at it, not at a menu with a message under it.

       Not the tuner. Going into it opens the microphone, and the tap that
       makes that free is a tap on the mode — a page opened from a message has
       not had one, so the asking would be a refusal that cannot be undone. */
    if(emCasa&&state.mode!=='tuner')entraModo(state.mode);
  }
  /* Standing where it landed, and after the rebuild rather than before it:
     changing mode walks the drawer back to the top, so a path set first is a
     path thrown away. Open the drawer now and the new one is in front of you,
     in the folder it was prepared in. */
  exPath=nova.f.slice();
  buildExercises();
  setStatus(nova.f.length
    ? tr('ex.gotInto','Saved "{n}" in {p}.',{n:nova.n,p:nova.f.join(' / ')})
    : tr('ex.got','Saved "{n}".',{n:nova.n}));
  setTimeout(()=>setStatus(''),3500);
  return true;
}
/* Which exercise has its code on the screen, and whether the field for pasting
   one in is open. Never both: they are the two ends of the same errand, and
   only one of them is yours at a time. */
let exSharing=null,exGetAberto=false;
function shareExercise(i){
  const e=exercises[i];if(!e)return;
  exSharing=(exSharing&&exSharing.e===e)?null:{e,code:textoDeEx(e),link:linkDeEx(e)};
  exGetAberto=false;
  buildExercises();
}
function fechaShare(){exSharing=null;buildExercises();}
function abreGet(){
  exGetAberto=true;exSharing=null;buildExercises();
  setTimeout(()=>{const f=document.getElementById('ex-get-field');if(f)f.focus();},0);
}
function fechaGet(){exGetAberto=false;buildExercises();}
function colaEx(){
  const f=document.getElementById('ex-get-field');
  if(!f)return;
  if(!f.value.trim()){f.focus();return;}
  if(!importaEx(f.value))f.select();
}
/* No clipboard, or no permission for it: selecting the code is what is left,
   and it is what people do anyway — the box is there to be read. */
function marcaCodigo(){
  const cx=document.getElementById('ex-share-code');
  if(cx){
    const r=document.createRange();r.selectNodeContents(cx);
    const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
  }
  setStatus(tr('ex.copyByHand','Copy it by hand — it is selected.'));
  setTimeout(()=>setStatus(''),3000);
}
function copiaTexto(txt,diz){
  const feito=()=>{setStatus(diz);setTimeout(()=>setStatus(''),2000);};
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(feito).catch(marcaCodigo);
  } else marcaCodigo();
}
function enviaEx(){
  if(!exSharing)return;
  const e=exSharing.e;
  if(navigator.share){
    navigator.share({title:e.n,text:e.n,url:exSharing.link}).catch(()=>{});
  } else copiaTexto(exSharing.link,tr('ex.linkCopied','Link copied.'));
}

function buildExercises(){
  const list=document.getElementById('ex-list');
  if(!list)return;
  // a folder can be deleted from under your feet by nothing else than this, but
  // a stale path would leave you standing in a room that is gone
  while(exPath.length&&!pastasDoModo().some(f=>mesmoCaminho(f,exPath)))exPath.pop();
  const trilho=document.getElementById('ex-crumbs');
  if(trilho){
    trilho.innerHTML='';
    if(exPath.length||pastasEm(exPath).length||exercisesDoModo().some(e=>mesmoCaminho(caminhoDe(e),exPath))){
      const passo=(nome,ate,aqui)=>{
        const b=document.createElement('button');
        b.className='ex-crumb'+(aqui?' here':'');b.type='button';b.textContent=nome;
        if(!aqui)b.onclick=()=>exGo(ate);
        trilho.appendChild(b);
      };
      if(exPath.length){
        passo(tr('sec.exercises','Exercises'),[],false);
        exPath.forEach((n,i)=>{
          const sep=document.createElement('span');sep.className='ex-crumb-sep';sep.textContent='›';
          trilho.appendChild(sep);
          passo(n,exPath.slice(0,i+1),i===exPath.length-1);
        });
      }
      trilho.appendChild(botaoApagar(apagaEx,()=>{apagaEx=!apagaEx;buildExercises();}));
    }
  }
  list.innerHTML='';
  // folders first, and each says what it is worth opening for
  pastasEm(exPath).forEach(nome=>{
    const caminho=exPath.concat([nome]);
    const row=document.createElement('div');row.className='ex-row';
    const b=document.createElement('button');
    b.className='pick-btn ex-fold';
    const n=document.createElement('span');n.className='ex-fold-name';
    const m=document.createElement('span');m.className='ex-mark';m.textContent='▸';
    const t=document.createElement('span');t.textContent=nome;
    n.appendChild(m);n.appendChild(t);
    const sub=document.createElement('span');sub.className='ex-sub';
    const dentro=contaSob(caminho),subs=subPastas(caminho);
    sub.textContent=dentro||subs
      ? tr('ex.count',{one:'{n} saved',other:'{n} saved'},{n:dentro})+
        (subs?' · '+tr('ex.folderCount',{one:'{n} folder',other:'{n} folders'},{n:subs}):'')
      : tr('ex.folderEmpty','empty');
    b.appendChild(n);b.appendChild(sub);
    b.setAttribute('aria-label',tr('ex.openFolder','Open {n}',{n:nome}));
    b.onclick=()=>exGo(caminho);
    row.appendChild(b);
    if(apagaEx){
      const d=document.createElement('button');
      d.className='pick-btn ex-del';d.textContent='✕';
      d.setAttribute('aria-label',tr('ex.deleteName','Delete {n}',{n:nome}));
      d.onclick=()=>deleteFolder(nome);
      row.appendChild(d);
    }
    list.appendChild(row);
  });
  exercises.forEach((e,i)=>{
    if(modoDe(e)!==state.mode||!mesmoCaminho(caminhoDe(e),exPath))return;
    const row=document.createElement('div');row.className='ex-row';
    const b=document.createElement('button');
    b.className='pick-btn';b.textContent=e.n;
    b.title=tr('ex.loadHint','Set everything up as it was saved');
    b.onclick=()=>loadExercise(i);
    /* Sending one is a thing you do to a name in this list, so it is a button
       on the row like moving it, and what comes up comes up here — not on a
       screen of its own that you would have to come back from. */
    const sh=document.createElement('button');
    sh.className='pick-btn ex-move ex-send';sh.textContent='↗';
    sh.setAttribute('aria-label',tr('ex.shareName','Send {n}',{n:e.n}));
    sh.onclick=()=>shareExercise(i);
    const mv=document.createElement('button');
    mv.className='pick-btn ex-move';mv.textContent='⇢';
    mv.setAttribute('aria-label',tr('ex.moveName','Move {n}',{n:e.n}));
    mv.onclick=()=>moveStart(i);
    row.appendChild(b);row.appendChild(sh);row.appendChild(mv);
    if(apagaEx){
      const d=document.createElement('button');
      d.className='pick-btn ex-del';d.textContent='✕';
      d.setAttribute('aria-label',tr('ex.deleteName','Delete {n}',{n:e.n}));
      d.onclick=()=>deleteExercise(i);
      row.appendChild(d);
    }
    list.appendChild(row);
  });
  // what is in hand, and the two things you can do with it
  const mov=document.getElementById('ex-moving');
  if(mov){
    mov.innerHTML='';
    if(exMoving){
      mov.style.display='';
      const diz=document.createElement('span');
      diz.textContent=tr('ex.moving','Moving "{n}" — walk to a folder',{n:exMoving.n});
      // where it already is, there is nothing to put down
      const jaAqui=mesmoCaminho(caminhoDe(exMoving),exPath);
      const aqui=document.createElement('button');
      aqui.className='clear-btn';aqui.type='button';aqui.style.marginTop='0';
      aqui.style.color='var(--text2)';aqui.style.borderColor='var(--border3)';
      aqui.textContent=tr('ex.dropHere','Put it here');
      aqui.onclick=moveHere;
      if(jaAqui)aqui.style.display='none';
      const nao=document.createElement('button');
      nao.className='clear-btn';nao.type='button';nao.style.marginTop='0';
      nao.textContent=tr('ex.cancel','✕ Cancel');
      nao.onclick=moveCancel;
      mov.appendChild(diz);mov.appendChild(aqui);mov.appendChild(nao);
    } else mov.style.display='none';
  }
  // the code of whichever one is being sent, and the two ways of sending it
  const cx=document.getElementById('ex-share');
  if(cx){
    if(exSharing&&exercises.indexOf(exSharing.e)<0)exSharing=null;
    cx.innerHTML='';
    if(exSharing){
      cx.style.display='';
      const t=document.createElement('div');t.className='ex-share-top';
      t.textContent=tr('ex.shareTitle','Send "{n}"',{n:exSharing.e.n});
      const cod=document.createElement('div');
      cod.className='ex-share-code';cod.id='ex-share-code';cod.textContent=exSharing.code;
      const diz=document.createElement('div');diz.className='ex-share-hint';
      diz.textContent=tr('ex.shareHint','The link opens it in their app and saves it there. Where a link cannot reach — an app kept on the home screen of an iPhone — send the code instead, and have it pasted into Receive.');
      const linha=document.createElement('div');linha.className='ex-share-row';
      const bt=(txt,fn)=>{
        const b=document.createElement('button');
        b.type='button';b.className='pick-btn ex-share-btn';b.textContent=txt;b.onclick=fn;
        linha.appendChild(b);return b;
      };
      bt(navigator.share?tr('ex.send','Send link'):tr('ex.copyLink','Copy link'),enviaEx);
      bt(tr('ex.copyCode','Copy code'),
         ()=>copiaTexto(exSharing.code,tr('ex.codeCopied','Code copied.')));
      const x=bt('✕',fechaShare);
      x.classList.add('ex-share-x');
      x.setAttribute('aria-label',tr('ex.close','Close'));
      cx.appendChild(t);cx.appendChild(cod);cx.appendChild(diz);cx.appendChild(linha);
    } else cx.style.display='none';
  }
  const f=document.getElementById('ex-name');
  if(f)f.placeholder=tr('ex.placeholder','Name this exercise');
  const sv=document.getElementById('ex-save');
  if(sv){
    const perg=saveArmado&&Date.now()<saveArmado;
    sv.textContent=perg?tr('ex.replaceQ','Replace?'):tr('ex.save','Save');
    sv.classList.toggle('armed',!!perg);
  }
  const nf=document.getElementById('ex-newfolder');
  if(nf)nf.textContent=tr('ex.newFolder','＋ Folder');
  /* The other end of the same errand: somebody sent you one. Closed it is a
     quiet line under the drawer, because most of the time nobody has. */
  const gt=document.getElementById('ex-get');
  if(gt){
    gt.innerHTML='';
    if(exGetAberto){
      gt.className='ex-get ex-new';
      const campo=document.createElement('input');
      campo.className='ex-name';campo.id='ex-get-field';campo.type='text';
      campo.autocomplete='off';campo.setAttribute('autocorrect','off');campo.spellcheck=false;
      // short, because the field is narrow: anything longer is cut off mid-word
      campo.placeholder=tr('ex.getPlaceholder','Code or link');
      campo.addEventListener('keydown',ev=>{
        if(ev.key==='Enter'){ev.preventDefault();colaEx();}
      });
      const ad=document.createElement('button');
      ad.className='pick-btn ex-save';ad.type='button';
      ad.textContent=tr('ex.add','Add');ad.onclick=colaEx;
      const x=document.createElement('button');
      x.className='pick-btn ex-save';x.type='button';x.textContent='✕';
      x.setAttribute('aria-label',tr('ex.close','Close'));x.onclick=fechaGet;
      gt.appendChild(campo);gt.appendChild(ad);gt.appendChild(x);
    } else {
      gt.className='ex-get';
      const b=document.createElement('button');
      b.type='button';b.className='ex-getbtn';
      b.textContent=tr('ex.get','↓ Receive an exercise');
      b.onclick=abreGet;
      gt.appendChild(b);
    }
  }
  const meus=exercisesDoModo().length;
  const pastas=pastasDoModo().length;
  const info=document.getElementById('ex-info');
  if(info)info.textContent=(exPath.length
    ? tr('ex.savingIn','Saving puts it in {p}.',{p:ondeEstou()})+' '
    : '')+(meus
    ? tr('ex.info','Saving under a name you already have asks first. An exercise carries the practice and how loud the click is, not the volume of the room or the theme.')
    : tr('ex.infoEmpty','Set the app up the way you want to practise, give it a name, and it will be here next time.'));
  const sum=document.getElementById('sum-exercises');
  if(sum)sum.textContent='· '+(meus
    ? tr('ex.count',{one:'{n} saved',other:'{n} saved'},{n:meus})+
      (pastas?' · '+tr('ex.folderCount',{one:'{n} folder',other:'{n} folders'},{n:pastas}):'')
    : (pastas?tr('ex.folderCount',{one:'{n} folder',other:'{n} folders'},{n:pastas}):tr('ex.none','none yet')));
}

/* ---------- patterns you have named ----------
   The working pattern is one slot, saved across launches, and that is what
   Custom plays. These are copies of it under names: taking one loads it into
   that slot, the way opening a document loads it into the editor. Editing after
   that changes the slot and not the saved copy until you save over the name
   again — which is the only model that lets you try something without losing
   what you had. */
const PAT_MAX=200;
let patterns=[];
function readPatterns(){
  try{
    const raw=localStorage.getItem('scaletune-studio-patterns');
    const a=raw?JSON.parse(raw):[];
    // the same guard, and the same fault: a pattern saved in the new shape has
    // no single list, so this was discarding every one of them on the way in
    patterns=Array.isArray(a)?a.filter(x=>x&&typeof x.n==='string'&&
      (Array.isArray(x.hits)||Array.isArray(x.h16)||Array.isArray(x.h12))).slice(0,PAT_MAX):[];
  }catch(e){patterns=[];}
}
function writePatterns(){
  try{localStorage.setItem('scaletune-studio-patterns',JSON.stringify(patterns));return true;}
  catch(e){setStatus(tr('ex.full','There is no room to save that.'));return false;}
}
function savePatternAs(){
  const field=document.getElementById('pat-name');
  const name=(field.value||'').trim().slice(0,40);
  if(!name){field.focus();setStatus(tr('ex.needName','Give it a name first.'));return;}
  const entry={n:name,grid:state.custom.grid,
               b16:state.custom.b16,b12:state.custom.b12,
               h16:JSON.parse(JSON.stringify(state.custom.h16)),
               h12:JSON.parse(JSON.stringify(state.custom.h12))};
  const at=patterns.findIndex(x=>x.n.toLowerCase()===name.toLowerCase());
  if(at<0&&patterns.length>=PAT_MAX){
    setStatus(tr('ex.tooMany','{n} is as many as fit. Delete one first.',{n:PAT_MAX}));
    setTimeout(()=>setStatus(''),3000);
    return;
  }
  if(at>=0&&!saveArmadoPara(name)){
    saveArmado=Date.now()+5000;saveArmadoNome=name.toLowerCase();
    buildPatternList();
    setStatus(tr('ex.askReplace','"{n}" is already here. Save again to write over it.',{n:name}));
    setTimeout(()=>{if(saveArmado&&Date.now()>=saveArmado){desarmaGuardar();setStatus('');}},5100);
    return;
  }
  saveArmado=0;saveArmadoNome='';
  if(at>=0)patterns[at]=entry; else patterns.unshift(entry);
  if(!writePatterns())return;
  field.value='';field.blur();buildPatternList();
  setStatus(at>=0?tr('ex.replaced','Replaced "{n}".',{n:name})
                 :tr('ex.saved','Saved as "{n}".',{n:name}));
  setTimeout(()=>setStatus(''),2000);
}
function loadPatternNamed(i){
  const x=patterns[i];if(!x)return;
  patLoadInto(state.custom,x);
  state.custom.grid=x.grid===12?12:16;
  document.getElementById('pat-name').value=x.n;                       // the working slot is what Custom plays
  /* Straight into the accompaniment, because a pattern you just chose and
     cannot hear reads as one that did not load. Nothing stops: the pattern is
     read fresh on every beat. */
  if(state.groove!=='custom')setGroove('custom');
  else {buildPatternEditor();buildGrooveRow();refreshSectionSummaries();}
  buildPatternList();
  setStatus(tr('ex.loaded','Opened "{n}".',{n:x.n}));
  setTimeout(()=>setStatus(''),1800);
}
function deletePatternNamed(i){
  const x=patterns[i];if(!x)return;
  patterns.splice(i,1);writePatterns();buildPatternList();
  setStatus(tr('ex.deleted','Deleted "{n}".',{n:x.n}));
  setTimeout(()=>setStatus(''),1600);
}
function buildPatternList(){
  const list=document.getElementById('pat-list');
  if(!list)return;
  list.innerHTML='';
  patterns.forEach((x,i)=>{
    const row=document.createElement('div');row.className='ex-row';
    const b=document.createElement('button');
    b.className='pick-btn';
    b.innerHTML='';
    b.append(document.createTextNode(x.n));
    const sub=document.createElement('span');
    sub.className='ex-sub';
    /* A saved pattern holds both times now, so the line under its name says
       what is in each of them. It was reading a field that stopped being
       written, and every one of them said nought hits, one bar. */
    const conta=(a,b2)=>tr('pat.hits',{one:'{n} hit',other:'{n} hits'},{n:(a||[]).length})+
      ' / '+tr('pat.bars',{one:'{n} bar',other:'{n} bars'},{n:b2||1});
    const velho=Array.isArray(x.hits);
    sub.textContent=velho
      ? conta(x.hits,x.bars)
      : tr('fig.simple','Simple')+' '+conta(x.h16,x.b16)+' · '+
        tr('fig.compound','Compound')+' '+conta(x.h12,x.b12);
    b.appendChild(sub);
    b.onclick=()=>loadPatternNamed(i);
    row.appendChild(b);
    if(apagaPat){
      const d=document.createElement('button');
      d.className='pick-btn ex-del';d.textContent='✕';
      d.setAttribute('aria-label',tr('ex.deleteName','Delete {n}',{n:x.n}));
      d.onclick=()=>deletePatternNamed(i);
      row.appendChild(d);
    }
    list.appendChild(row);
  });
  const dm=document.getElementById('pat-del-mode');
  if(dm){
    dm.innerHTML='';
    if(patterns.length)dm.appendChild(botaoApagar(apagaPat,()=>{apagaPat=!apagaPat;buildPatternList();}));
  }
  const f=document.getElementById('pat-name');
  if(f)f.placeholder=tr('pat.namePlaceholder','Name this pattern');
  const sv=document.getElementById('pat-save');
  if(sv){
    const perg=saveArmado&&Date.now()<saveArmado;
    sv.textContent=perg?tr('ex.replaceQ','Replace?'):tr('ex.save','Save');
    sv.classList.toggle('armed',!!perg);
  }
  const info=document.getElementById('pat-mine-info');
  if(info)info.textContent=patterns.length
    ? tr('pat.mineInfo','Taking one loads it into the pattern below. What you write after that changes the pattern, not the saved copy, until you save over the name again.')
    : tr('pat.mineEmpty','Write a pattern below, give it a name, and it will be here next time.');
}

/* The one thing worth remembering across launches: the app opens clean on
   purpose, but a pattern you wrote is your work, not a view setting. */
/* The working pattern is not remembered between launches, and nor is the kit or
   the mixer. What you were in the middle of is not what you meant to keep: the
   saves are, and they are one tap away. Opening the app puts everything at
   zero, the way the scale, the mode and the metronome already did — this was
   the one thing that carried over, and it made the app open in the middle of
   something you had finished with. */

function buildDensityRow(){
  const row=document.getElementById('density-row');
  if(!row)return;
  const line=document.getElementById('density-line');
  // a pattern of your own is already exactly as full as you made it
  const applies=grooveOn()&&state.groove!=='custom';
  if(line)line.style.display=applies?'':'none';
  row.innerHTML='';
  [['light',tr('density.light','Light')],['normal',tr('density.normal','Normal')],['busy',tr('density.busy','Busy')]].forEach(([k,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.density===k?' active':'');
    b.textContent=label;
    b.onclick=()=>{
      state.density=k;buildDensityRow();buildGrooveRow();
      refreshSectionSummaries();liveChange();
    };
    row.appendChild(b);
  });
  gridify(row);
}

/* A level per drum. The faders are where the ear says they should be rather
   than where the pattern put them: brushes and a foot hi-hat, for instance,
   balance differently on a phone than on headphones. */
const MIX_VOICES=[['k','Bass drum'],['s','Snare'],['h','Hi-hat'],['o','Open hat'],
                  ['d','Ride'],['r','Clave'],['w','Brush sweep'],['x','Brush tap']];
/* A ghost note is the snare played softly and the bossa's bass drum is the bass
   drum, so they answer to those faders — without this the snare fader left the
   funk's ghosts where they were and the bass fader did nothing at all under a
   bossa, which is what "some of them do nothing" was. */
const MIX_OF={g:'s',b:'k',p:'h'};
function mixLevel(voice){
  const k=MIX_OF[voice]||voice;
  const v=state.mix&&state.mix[k];
  return (v==null)?1:v;
}
// which drums the pattern in force actually uses, so a fader that can do nothing
// can say so rather than look broken
function mixUsed(){
  const G=grooveDef();
  const set=new Set();
  if(G)G.hits.forEach(h=>set.add(MIX_OF[h[1]]||h[1]));
  if(GROOVES[state.groove]&&GROOVES[state.groove].brushes&&state.balladHat)set.add('h');

  return set;
}
function mixSummary(){
  const el=document.getElementById('mix-sum');
  if(!el)return;
  const moved=MIX_VOICES.filter(([k])=>Math.abs((state.mix[k]||1)-1)>0.01);
  el.textContent=moved.length
    ? '· '+moved.map(([k])=>mixLabel(k).split(' ')[0].toLowerCase()+' '+Math.round(state.mix[k]*100)+'%').join(', ')
    : '· '+tr('mix.even','even');
}
function buildMixer(){
  const host=document.getElementById('mix-rows');
  if(!host)return;
  // the rows carry the drum names, so a change of language has to write them
  // again; the levels live in state and are painted back below
  if(host.dataset.lang!==LANG){host.innerHTML='';host.dataset.lang=LANG;}
  if(!host.children.length){
    MIX_VOICES.forEach(([k,name])=>{
      const row=document.createElement('div');row.className='mix-row';
      const label=document.createElement('span');label.className='mix-name';label.textContent=mixLabel(k);
      const sl=document.createElement('input');
      sl.type='range';sl.min='0';sl.max='150';sl.step='5';
      sl.setAttribute('aria-label',tr('mix.level','{name} level',{name:mixLabel(k)}));
      const out=document.createElement('span');out.className='val';
      sl.oninput=()=>{
        state.mix[k]=parseInt(sl.value,10)/100;
        out.textContent=sl.value+'%';
        // the sweep is one long sound: it has to be told, not waited for
        if(k==='w'&&brushBed)
          brushBed.g.gain.setTargetAtTime(brushBedLevel(),audioCtx.currentTime,0.05);mixSummary();
      };
      row.append(label,sl,out);
      host.appendChild(row);
      row.dataset.voice=k;
    });
  }
  [...host.children].forEach(row=>{
    const k=row.dataset.voice, v=Math.round((state.mix[k]!=null?state.mix[k]:1)*100);
    poeFader(row.querySelector('input'),String(v));
    row.querySelector('.val').textContent=v+'%';
  });
  paintMixUsed();
  wireFold('mix-head','mix-body');
  const reset=document.getElementById('mix-reset');
  if(reset)reset.textContent=tr('mix.reset','✕ Level again');
  if(reset&&!reset.dataset.wired){
    reset.dataset.wired='1';
    reset.onclick=()=>{
      MIX_VOICES.forEach(([k])=>state.mix[k]=1);buildMixer();
    };
  }
  mixSummary();
}

/* Which faders can be heard right now. A pattern of your own is edited a cell
   at a time, so this runs on every edit: put a ride in and the ride fader lights
   up with it. */
function paintMixUsed(){
  const host=document.getElementById('mix-rows');
  if(!host||!host.children.length)return;
  const used=mixUsed();
  [...host.children].forEach(row=>{
    row.classList.toggle('unused',grooveOn()&&!used.has(row.dataset.voice));
  });
  const note=document.getElementById('mix-note');
  if(!note)return;
  if(!grooveOn())note.textContent=tr('mix.pickStyle','choose a style to hear these');
  else if(state.groove==='custom')note.textContent=tr('mix.notYours','the faded ones are not in your pattern yet');
  else{
    const G=grooveDef();
    note.textContent=tr('mix.faded','the faded ones are not in {what}',{what:(G?grooveLabel(state.groove):tr('mix.thisPattern','this pattern'))});
  }
}

function buildHatRow(){
  const row=document.getElementById('hat-row');
  if(!row)return;
  const G=GROOVES[state.groove];
  const line=document.getElementById('hat-line');
  if(line)line.style.display=(G&&G.brushes)?'':'none';
  row.innerHTML='';
  [[false,tr('common.off','Off')],[true,tr('common.on','On')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.balladHat===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{state.balladHat=v;buildHatRow();buildGrooveRow();buildMixer();refreshSectionSummaries();liveChange();};
    row.appendChild(b);
  });
  gridify(row);
}

function buildKitRow(){
  const row=document.getElementById('kit-row');
  if(!row)return;
  const line=document.getElementById('kit-line');
  /* Whether an accompaniment is chosen, not whether it happens to have anything
     in it yet. Custom starts empty, so asking for hits hid the kit at exactly
     the moment you were about to write for it — and the kit is what you write
     for. */
  if(line)line.style.display=(grooveAllowed()&&state.groove!=='click')?'':'none';
  row.innerHTML='';
  [['recorded',tr('kit.recorded','Recorded')],['machine',tr('kit.machine','Machine')]].forEach(([k,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.kit===k?' active':'');
    b.textContent=label;
    b.onclick=()=>{
      state.kit=k;buildKitRow();
      if(k!=='machine')Promise.resolve(initAudio()).then(loadDrums).catch(()=>{});
      refreshSectionSummaries();
    };
    row.appendChild(b);
  });
  gridify(row);
}

function setGroove(k){
  const hadWritten=grooveOn()&&state.groove!=='custom';
  const sigBefore=state.sig;
  state.groove=k;
  /* The written styles are in four. Rather than let one run against a bar it was
     not written for, the bar goes to four while a style plays and comes back to
     what it was when the click returns. A pattern of your own is not written in
     anything until you write it, so it takes the bar it finds and keeps it. */
  const written=grooveOn()&&state.groove!=='custom';
  if(written){
    if(state.sig!==4){if(!hadWritten)state.sigBeforeGroove=state.sig;setSig(4);}
  } else if(hadWritten&&state.sigBeforeGroove){
    const back=state.sigBeforeGroove;state.sigBeforeGroove=null;setSig(back);
  }
  /* The brushes are a held bed of noise, not a hit: nothing in the beat stops
     it, so changing the style under a running metronome left the sweep humming
     under the new one until the transport was stopped and started again. It is
     dropped here, and the first swirl of a style that uses it starts it. */
  stopBrushBed();
  // fetch them now rather than on the first beat, and only once there is a
  // context to decode them into
  if(grooveOn()&&state.kit!=='machine')Promise.resolve(initAudio()).then(loadDrums).catch(()=>{});
  buildGrooveRow();updateSupersededControls();splitMetro(state.mode!=='tuner');
  refreshSectionSummaries();
  /* What is playing is read fresh every beat, so a style can be swapped under a
     running metronome without touching the transport. The one thing that cannot
     change quietly is the length of the bar — the pulse has to be re-anchored
     for that — so the transport is only disturbed when the bar actually moved. */
  if(state.sig!==sigBefore)restartIfPlaying();
}

// Drone: a click over a held note is a choice, so it is asked for and starts off.
function buildMetroOnRow(){
  const row=document.getElementById('metro-on-row');
  if(!row)return;
  const on=state.mode==='drone';
  const block=document.getElementById('metro-on-block');
  if(block)block.style.display=on?'':'none';
  document.querySelectorAll('#metro-section .metro-body').forEach(b=>b.classList.toggle('no-switch',!on));
  row.innerHTML='';
  [[false,tr('common.off','Off')],[true,tr('common.on','On')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.metroInDrone===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{state.metroInDrone=v;buildMetroOnRow();refreshSectionSummaries();restartIfPlaying();};
    row.appendChild(b);
  });
  gridify(row);
}

/* The switch on the tempo line and the Off/On inside the panel are the same
   choice, so they are the same code and are painted from the same state. */
function togglePoly(){
  state.poly.on=!state.poly.on;
  buildPolyBeats();updateSupersededControls();buildPassRow();buildTempoStepRow();
  buildPolyModeRow();updatePracticeInfo();refreshSectionSummaries();restartIfPlaying();
}
function pintaPolySwitch(){
  /* The tempo page holds the polyrhythm now, and two rows of pulses take room
     one row did not: the page says which of the two it is showing, and gives a
     little where it has to. */
  document.body.classList.toggle('compoly',!!state.poly.on);
  const b=document.getElementById('poly-switch');
  if(!b)return;
  // wherever the polyrhythm itself is available, which is everywhere but the tuner
  b.style.display=(state.mode==='tuner')?'none':'';
  b.classList.toggle('on',!!state.poly.on);
}

function buildPolyModeRow(){
  const row=document.getElementById('polymode-row');if(!row)return;
  row.innerHTML='';
  [[false,tr('common.off','Off')],[true,tr('common.on','On')]].forEach(([v,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.poly.on===v?' active':'');
    b.textContent=label;
    b.onclick=()=>{
      state.poly.on=v;
      buildPolyBeats();updateSupersededControls();buildPassRow();buildTempoStepRow();updatePracticeInfo();refreshSectionSummaries();restartIfPlaying();
    };
    row.appendChild(b);
  });
}

function buildPolyNotesRow(){
  const row=document.getElementById('polynotes-row');if(!row)return;
  // There are only two layers to choose between under a polyrhythm, and nothing
  // to follow either of them when the metronome plays alone.
  /* Nothing to follow either layer where there is no line to follow it: the
     metronome plays alone, and a drone holds its own note and plays no
     sequence — the control was there in Drone doing nothing at all. */
  const block=document.getElementById('polynotes-block');
  if(block)block.style.display=(state.poly.on&&!pulseOnly())?'':'none';
  row.innerHTML='';
  /* Three answers, not two: either layer, or let it change hands by itself. */
  [['a',tr('poly.the','the {n}',{n:state.poly.a})],
   ['b',tr('poly.the','the {n}',{n:state.poly.b})],
   ['alt',tr('poly.swap','Change')]].forEach(([k,label])=>{
    const b=document.createElement('button');
    b.className='pick-btn'+(state.poly.notesFollow===k?' active':'');
    b.textContent=label;
    b.onclick=()=>{
      state.poly.notesFollow=k;
      if(k!=='alt')polyLado=k;
      buildPolyNotesRow();renderPolyBeats();
      updatePracticeInfo();refreshSectionSummaries();
    };
    row.appendChild(b);
  });
  gridify(row);
  buildFollowEveryRow();
}
/* And how long it stays on each side, counted in bars of the base layer. */
const FOLLOW_BARS_MAX=8;
function buildFollowEveryRow(){
  const sel=document.getElementById('follow-bars');
  const line=document.getElementById('followevery-line');
  if(!sel)return;
  const mostra=state.poly.on&&!pulseOnly()&&state.poly.notesFollow==='alt';
  if(line)line.style.display=mostra?'':'none';
  if(!sel.options.length){
    for(let i=1;i<=FOLLOW_BARS_MAX;i++)sel.appendChild(new Option(i,i));
    sel.addEventListener('change',()=>{
      state.practice.followBars=Math.max(1,Math.min(FOLLOW_BARS_MAX,parseInt(sel.value,10)||1));
      polyCiclos=0;
      buildFollowEveryRow();updatePracticeInfo();refreshSectionSummaries();
    });
  }
  sel.value=String(followBars());
}

const POLY_MIN=2,POLY_MAX=16;
function setPolyCount(which,n){
  const v=Math.max(POLY_MIN,Math.min(POLY_MAX,Math.round(n)||POLY_MIN));
  state.poly[which]=v;
  buildPolyBeats();refreshSectionSummaries();
}

// The time signature describes the single grid the polyrhythm replaces, so it
// is put away while it is on rather than left visible doing nothing.
function updateSupersededControls(){
  const on=state.poly.on;
  ['sig-block'].forEach(id=>{
    const el=document.getElementById(id);
    if(el)el.style.display=on?'none':'';
  });
  /* A polyrhythm is a grid of its own, which leaves no room for a style at all;
     and outside Metro there is no accompaniment to speak of. */
  ['groove-block','mixer-block','pattern-block'].forEach(id=>{
    const el=document.getElementById(id);
    if(el)el.style.display=(on||!grooveAllowed())?'none':'';
  });
  /* A drone has no bar to be counted into and nothing to come in on. It is the
     one panel in the metronome that cannot do anything in one of the modes. */
  const cb=document.getElementById('count-block');
  if(cb)cb.style.display=(state.mode==='drone')?'none':'';
  /* Dropout only means something where the pulse is the only thing keeping
     time. In the note modes the app is playing the line itself, so taking the
     clicks away leaves you the tempo anyway and there is nothing to hold on to
     alone — it belongs to the metronome by itself and to the drone, which has
     no pulse of its own at all. */
  const gb=document.getElementById('gap-block');
  if(gb)gb.style.display=(state.mode==='metro'||state.mode==='drone')?'':'none';
  /* And a style puts the subdivision away for the same reason the polyrhythm
     does. A kit is placed in twelfths of the beat whatever figure is chosen,
     and the sub-clicks are already silent under one, so the figure — and the
     table of figures that rotates them — change nothing anybody can hear. Only
     where the metronome is the thing playing: in the note modes the figure is
     what the notes are made of. */
  /* Its visibility belongs to the pages now: it is a box on the front of the
     metronome and a page behind it, on or off. */
  const pblock=document.getElementById('poly-block');
  if(pblock&&!PAGINAS['metro-section'])pblock.style.display=(on&&state.mode!=='tuner')?'':'none';
  const sob=on||(grooveOn()&&pulseOnly());
  const sb=document.getElementById('subdiv-block');
  if(sb)sb.style.display=sob?'none':'';
  /* Under a style the bar stays on the screen — it is still four beats and the
     circles still show which one you are on — but the accents are the pattern's
     now, so tapping them would promise something it cannot do. */
  const styled=!on&&grooveOn();
  const beats=document.getElementById('beats-row');
  /* By class this found whichever hint came first in the document — and Metro
     moves these blocks about, so once the polyrhythm's own hint came first it was
     the one being hidden, and it stayed hidden. Each is addressed by where it
     lives instead. */
  const hint=document.querySelector('#sig-block .beats-hint');
  const polyHint=document.querySelector('#poly-controls .beats-hint');
  if(polyHint)polyHint.style.display='';

  if(beats){beats.style.display=on?'none':'';beats.classList.toggle('locked',styled);}
  if(hint){
    hint.style.display=on?'none':'';
    /* The hint is written in the markup and also written here, so both have to
       say it the same way — this line held the English on its own, and whichever
       ran last won. It reads from the same key the markup carries. */
    hint.textContent=styled?tr('beats.styled','the style plays the accents')
                           :tr('tap-a-beat-accent-it','tap a beat: accent it, then silence it');
  }
  /* Whether the rotation has anything to alternate changes with the study
     list, and the list is edited from a panel of its own — so the question is
     asked again here, where every panel's visibility is decided. */
  buildBothWaysRow();
  pintaPolySwitch();
  /* What a pass is depends on whether a polyrhythm is on, and this is where
     that is decided. */
  buildPassRow();
  arrumaPaginas();      // the pages have the last word on what is on the screen
  // and in Metro the pulses take the place the bar has just left
  splitMetro(state.mode!=='tuner');
  /* Which panels are on the screen has just been decided, and the marks sit on
     the panels — so this is where they are put back. */
  paintHelpMarks();
  pintaFaders();      // a fader drawn again, or moved by anything but a hand
}

/* With notes playing, every beat is plain: an accent imposes a bar on someone
   who may not want one, and tapping a beat is how you ask for it. The metronome
   on its own has nothing to show but the bar, so there the chosen bar length has
   to be audible — its first beat carries the accent until you silence it.

   "The metronome on its own" used to be two things: Metro mode, and a Metro only
   button that muted the notes in the other modes. The button is gone — Metro
   mode is that, and better — so this is now simply the mode. */
function defaultAccent(i){return (i===0&&notesSilent())?'low':'high';}

/* Every beat back to plain — none accented, none silenced. Marked as chosen, so
   the metronome's own accented downbeat does not come back and undo it. */
function clearAccents(){
  for(let i=0;i<state.accents.length;i++)state.accents[i]='high';
  state.accentsTouched=true;
  renderBeats();
}

// the same for the two cross-rhythm layers, both at once: they are one figure
function clearPolyAccents(){
  const P=state.poly;
  for(let i=0;i<P.accA.length;i++)P.accA[i]='high';
  for(let i=0;i<P.accB.length;i++)P.accB[i]='high';
  P.touched=true;
  renderPolyBeats();
}

function buildBeats(){
  // Whatever you set survives a change of bar length; what you never touched
  // follows the default, so switching to Metro brings its downbeat with it.
  const prev=state.accentsTouched?(state.accents||[]):[];
  state.accents=[];
  for(let i=0;i<state.sig;i++)state.accents[i]=prev[i]||defaultAccent(i);
  renderBeats();
}

/* ---------- the pulse, while it runs ----------
   The circles you tap to set the accents live inside the Bar page. A page is
   opened to change something and closed again, so once the panels became boxes
   the running metronome had nothing on the screen at all. This is the same bar,
   drawn again at twice the size, shown only while it plays and only where there
   is a pulse to show: the metronome's own mode, a mode being clicked over, and
   the drone when a click has been asked for. */
function temPulso(){
  if(state.mode==='drone')return !!state.metroInDrone;
  return state.mode!=='tuner'&&state.mode!=='ear';
}
/* Only beats: the circles alone, on the whole screen. Asked for from the tempo
   page, and it stands whether the metronome is running or not — you set it up,
   you press Start, and there is nothing else to look at. */
let soBolinhas=false;
function abreBolinhas(){
  soBolinhas=true;
  renderPulse();pintaCasa();
  const sc=document.getElementById('scroll-area');
  if(sc)sc.scrollTop=0;
}
function fechaBolinhas(){
  if(!soBolinhas)return;
  soBolinhas=false;
  renderPulse();pintaCasa();
}
function pulsoLigado(){return soBolinhas&&temPulso();}
function pulsoDots(row,n,acc,quadrado){
  row.innerHTML='';
  for(let i=0;i<n;i++){
    const d=document.createElement('div');
    d.className='beat-dot'+(quadrado?' poly':'')+' acc-'+acc(i);
    row.appendChild(d);
  }
  row.style.display=n?'':'none';
  layoutBeats(row);
}
function renderPulse(){
  const wrap=document.getElementById('pulse-wrap');
  if(!wrap)return;
  document.body.classList.toggle('bolinhas',pulsoLigado());
  if(!pulsoLigado())return;
  const uma=document.getElementById('pulse-row');
  const a=document.getElementById('pulse-poly-a'),b=document.getElementById('pulse-poly-b');
  if(state.poly.on){
    pulsoDots(uma,0,()=>'high');
    pulsoDots(a,state.poly.a,i=>polyAccFor('a',i));
    pulsoDots(b,state.poly.b,i=>polyAccFor('b',i),true);
  }else{
    pulsoDots(uma,state.sig,i=>state.accents[i]||'high');
    pulsoDots(a,0,()=>'high');
    pulsoDots(b,0,()=>'high');
  }
  pintaPulsoBpm();
  marcaQuemCarrega();
}
/* The one number worth reading while it runs. It is written here and nowhere
   else on a running screen — the box that used to carry it says only its name
   now, and the Tempo page has it in full. */
function pintaPulsoBpm(){
  const el=document.getElementById('pulse-bpm');
  if(el)el.textContent=state.bpm+' BPM';
}
function renderBeats(){
  const row=document.getElementById('beats-row');row.innerHTML='';
  for(let i=0;i<state.sig;i++){
    const d=document.createElement('div');
    d.className='beat-dot acc-'+state.accents[i];
    d.id='beat-'+i;
    d.title=tr('beat.tap','Tap: accent → normal → silent');
    d.onclick=()=>{
      state.accents[i]=ACCENT_CYCLE[(ACCENT_CYCLE.indexOf(state.accents[i])+1)%ACCENT_CYCLE.length];
      state.accentsTouched=true;
      renderBeats();
    };
    row.appendChild(d);
  }
  layoutBeats(row);
  renderPulse();      // the bar changed, and the running display is the same bar
}

/* ---------- collapsible sections ---------- */
// Closed sections carry a one-line summary of what is set inside them, so
// folding a section away never hides what it is doing.
/* The metronome's two summaries say the same things; the shorter one leaves out
   what Metro already has on the screen. Written once so they cannot drift. */
function metroBits(bits){
  if(state.countBars>0)bits.push(
    tr('sum.countIn',{one:'{n}-bar count-in',other:'{n}-bar count-in'},{n:state.countBars})
    +(state.countWhen==='key'?tr('sum.countIn.key',', each new key')
     :(state.countWhen==='change'?tr('sum.countIn.change',', each change')
     :(state.countWhen==='round'?tr('sum.countIn.round',', each round'):''))));
  if(state.poly.on)bits.push(tr('sum.against','{a} against {b}',{a:state.poly.a,b:state.poly.b}));
  else if(grooveOn())bits.push(grooveLabel(state.groove));
}
function figureBit(){
  return subdivListOn()&&subdivOrder().length>1
    ? tr('sum.figures',{one:'{n} figure',other:'{n} figures'},{n:subdivOrder().length})
    : subdivLabelPlain(currentSubdiv());
}
function beatBits(){
  if(state.poly.on||grooveOn())return [];
  return [tr('sum.beatsPerBar',{one:'{n} beat per bar',other:'{n} beats per bar'},{n:state.sig}),
          figureBit()];
}
// the figure named as prose rather than as the note-head on its button
function subdivLabelPlain(k){
  return {1:tr('fig.quarters','quarters'),2:tr('fig.eighths','eighths'),
          '2s':tr('fig.swing','swing'),3:tr('fig.triplets','triplets'),
          4:tr('fig.sixteenths','sixteenths')}[k]||'';
}

const SECTIONS=[
  {id:'sec-scales',   sum:'sum-scales',group:'notes',
   text:()=>{
     if(useListOn())return bareName(NOTES.indexOf(state.root))+' · '+(activeList().length
       ?tr('sum.inRotation',{one:'{n} in rotation',other:'{n} in rotation'},{n:activeList().length})
       :tr('sum.nothingChosen','nothing chosen'));
     const n=state.mode==='scale'?state.scaleName:state.chordName;
     return n?bareName(NOTES.indexOf(state.root))+' '
       +(state.mode==='arpeggio'?chordLabel(n):scaleLabel(n)):tr('sum.nothingChosen','nothing chosen');
   }},
  {id:'sec-range',    sum:'sum-range',group:'range',
   text:()=>tr('range.octaves',{one:'{n} octave',other:'{n} octaves'},{n:state.span})+' · '+
        dirLabel(state.direction)+' · '+tr('sum.fromOctave','from octave {n}',{n:state.rootOct})},
  // Pattern reads here now, where it is set
  // Free's Range section shares a group with the Scale one: folding either
  // folds both, so the layout does not change under you when switching mode.
  /* The drone's notes read the way Free's do: the notes themselves, which is
     what you want to see from the front of the mode. */
  {id:'drone-section',sum:'sum-drone',group:'notes',
   text:()=>{
     const ks=Object.keys(state.droneSelected||{});
     if(!ks.length)return tr('sum.noneChosen','none chosen');
     return ks.map(pc=>semitone(pc,state.droneSelected[pc])).sort((a,b)=>a-b).map(nameOf).join(' ');
   }},
  {id:'sec-freenotes',sum:'sum-freenotes',group:'notes',
   text:()=>{
     const root=bareName(NOTES.indexOf(state.freeRoot||state.root));
     const n=Object.keys(state.freeSelected).length;
     if(!n)return root+' · '+tr('sum.noneChosen','none chosen');
     return Object.keys(state.freeSelected)
       .map(pc=>semitone(pc,state.freeSelected[pc])).sort((a,b)=>a-b).map(nameOf).join(' ');

   }},
  {id:'sec-freerange',sum:'sum-freerange',group:'range',
   text:()=>tr('range.octaves',{one:'{n} octave',other:'{n} octaves'},{n:state.freeSpan})+' · '+
        dirLabel(state.freeDirection)},
  {id:'sec-sound',    sum:'sum-sound',
   text:()=>{
     const t=TIMBRES.find(x=>x.k===state.timbre);
     return timbreLabel(state.timbre)+' · '+Math.round(state.volume*100)+'%';
   }},
  /* This drawer is the mode's, so the line on its lid counts what is in this
     one — the other modes' work is not what you are looking at. */
  {id:'sec-exercises',sum:'sum-exercises',
   text:()=>{
     const meus=exercisesDoModo().length,pastas=pastasDoModo().length;
     if(!meus)return pastas
       ? tr('ex.folderCount',{one:'{n} folder',other:'{n} folders'},{n:pastas})
       : tr('ex.none','none yet');
     return tr('ex.count',{one:'{n} saved',other:'{n} saved'},{n:meus})+
       (pastas?' · '+tr('ex.folderCount',{one:'{n} folder',other:'{n} folders'},{n:pastas}):'');
   }},
  {id:'sec-progress', sum:'sum-progress',
   text:()=>{
     const b=[];
     if(state.seqPattern&&state.seqPattern!=='plain')b.push(lab('seqpat',state.seqPattern,state.seqPattern));
     if(state.practice.rootMove==='fourths')b.push(tr('sum.fourths','cycle of 4ths'));
     if(modesRunOn())b.push(tr('sum.modes','through the modes of {key}',{key:modesKeyName()}));
     if(runsOnce())b.push(tr('sum.once','one round'));
     return b.length?b.join(' · '):tr('common.off.lower','off');
   }},
  {id:'metro-section',sum:'sum-metro',
   text:()=>{
     const bits=[tr('sum.bpm','{n} BPM',{n:state.bpm})];
     if(state.mode==='drone'&&!state.metroInDrone)return tr('common.off.lower','off');
     metroBits(bits);
     bits.push(...beatBits());
     return bits.join(' · ');
   }},
  /* The same reading, minus the two things Metro already has on the screen. */
  {id:'metro-more',   sum:'sum-metro-more',
   text:()=>{
     const bits=[];
     metroBits(bits);
     if(!state.poly.on&&!grooveOn())bits.push(figureBit());
     return bits.join(' · ');
   }},
  {id:'sec-rhythm',   sum:'sum-rhythm',
   text:()=>{
     const bits=[state.alignPasses?tr('sum.restarts','restarts each round'):tr('sum.drifts','drifts')];
     if(state.poly.on)bits.push(state.poly.notesFollow==='alt'
       ?tr('poly.swapping','changing layer')
       :tr('sum.following','following the {n}',{n:state.poly[polySegue()]}));
     return bits.join(' · ');
   }},
];

/* Every section starts closed, every time the app opens. On a phone that puts
   the modes and Start on the first screen with nothing to scroll past, and it
   is the same screen every time — a panel left open days ago is not something
   you remember doing. Within a session the sections stay as you set them. */

function refreshSectionSummaries(){
  SECTIONS.forEach(s=>{
    const el=document.getElementById(s.sum);
    if(el)try{el.textContent='· '+s.text();}catch(e){el.textContent='';}
  });
  /* Whatever changed a summary can have changed whether a clear has anything
     to do — and whether there is now a rotation for Up-Down to alternate. All
     of it is answered in the same breath, which is the only way these keep up
     with every panel that can change them. */
  pintaClears();
  if(!painelAberto&&paineisDoModo()&&!emCasa)buildPanelRow();
  buildBothWaysRow();
  buildTurnRow('turn-line','turn-row',()=>state.direction);
  buildTurnRow('free-turn-line','free-turn-row',()=>state.freeDirection);
}

/* How many columns a row of choices gets. Up to five items keep one row each,
   because five is what the mode row has and the eye already knows that width.
   Beyond that they fold: twelve roots to six across, seven modes to four. The
   leftover cells stay empty rather than stretching the last row, which is the
   whole point — every row ends on the same edge. */
function colsFor(n){
  if(n<=5)return n||1;
  if(n===6)return 3;
  if(n===7||n===8)return 4;
  if(n===9)return 3;
  return 6;
}
function gridify(row){
  if(!row||row.dataset.cols==='fixed')return;
  const n=[...row.children].filter(c=>c.nodeType===1).length;
  // The rotation holds whole names, and can hold thirty of them, so it keeps to
  // three across however long it gets.
  const cols=row.classList.contains('rot-chips')?Math.min(3,n||1):colsFor(n);
  row.style.setProperty('--cols',cols);
}
function gridifyAll(){document.querySelectorAll('.btn-wrap,.rot-chips').forEach(gridify);}

/* How to lay out a row of pulses. One line if the circles can stay big enough to
   hit; otherwise as few lines as will keep them there, with equal columns so no
   line ends ragged. Sixteen against sixteen on a phone would put seven on a line
   and two on the next, which looks like an accident rather than a cycle. */
/* DOT_MIN is the size below which a row is better split than squeezed. Set at
   the smallest tappable circle it gave twelve pulses on one line at 18px right
   beside sixteen on two lines at 28 — the same panel, two different sizes. A
   comfortable floor keeps the sizes near each other. */
const DOT_MAX=28,DOT_MIN=20,DOT_GAP=8;
/* The running display is read from a stand, not tapped: its circles are twice
   the size, and they give way later — four beats across a phone come out at 64,
   and only sixteen against sixteen fall back to the tapping size. */
const PULSE_MAX=64,PULSE_MIN=22;
/* On the screen that is nothing but circles they take what the width gives, and
   the circles on a page — where they are tapped as well as watched — are half
   way between that and the size they are in a panel. */
const PULSE_SO=120;
/* On a page the circles are bigger than in a panel — they are watched there as
   well as tapped — but not on a short screen, where the page has to fit. */
const dotDaPagina=()=>(innerHeight>700?44:32);
function layoutBeats(row){
  if(!row)return;
  const n=row.children.length;
  if(!n)return;
  const pulso=row.classList.contains('pulse');
  /* The running row is measured on itself, not on what holds it: clientWidth
     counts padding, and the room reserved around the circles for the light they
     throw would have been handed straight back to the circles. */
  const w=pulso?row.clientWidth:(row.parentElement?row.parentElement.clientWidth:0);
  if(!w)return;
  const so=document.body.classList.contains('bolinhas');
  const naPagina=!pulso&&row.closest&&row.closest('.pagina-aberta');
  const MAX=pulso?(so?PULSE_SO:PULSE_MAX):(naPagina?dotDaPagina():DOT_MAX);
  const MIN=pulso?PULSE_MIN:DOT_MIN;
  let cols=n,rows=1;
  while(cols>1&&(w-(cols-1)*DOT_GAP)/cols<MIN){rows++;cols=Math.ceil(n/rows);}
  const size=Math.max(MIN,Math.min(MAX,Math.floor((w-(cols-1)*DOT_GAP)/cols)));
  row.style.setProperty('--cols',cols);
  row.style.setProperty('--dot',size+'px');
}
function layoutAllBeats(){document.querySelectorAll('.beats-row').forEach(layoutBeats);}

/* When the closed panels do not fill the screen, the space left over is shared
   between them rather than left in a heap above the Start button. Once anything
   is opened and the content is taller than the room, the extra goes back to
   nothing and it scrolls as it did. Capped, so three panels on a tall screen do
   not drift half a screen apart. */
/* Metro's front screen is made to fit, by measuring: it is offered the room it
   would like, and if that overflows it is tightened a step and asked again.
   Centring comes last and only if it fits, because auto margins on something
   taller than the box put its top out of the scroll's reach. */
const FIT_TIERS=['tight','tighter','tightest'];
function centreMetro(){
  const sc=document.getElementById('scroll-area');
  if(!sc)return;
  sc.classList.remove('centred',...FIT_TIERS);
  /* The tiers were written when Metro was one screen holding everything it
     could do, and they gave its airiness back a step at a time rather than
     scroll. A panel of boxes and a page behind each of them is built to fit by
     construction, and the tightening was fighting it: the tempo page's number
     is sized from the screen, and .scroll.tighter put it back to 32px. Where
     there are pages there is nothing to tighten. */
  if(document.body.classList.contains('paginas'))return;
  const over=()=>sc.scrollHeight>sc.clientHeight+1;
  for(const tier of FIT_TIERS){
    if(!over())break;
    sc.classList.add(tier);
  }
  // if it scrolls anyway — a panel is open — the tightening bought nothing, and
  // a cramped screen that scrolls is worse than a comfortable one
  if(over()){sc.classList.remove(...FIT_TIERS);return;}
  /* Metro and the Tuner are each one thing on an otherwise empty screen. Left
     to the top they sit under the modes with all the room below them, which
     reads as unfinished rather than as roomy. */
  if(state.mode==='metro'||state.mode==='tuner')sc.classList.add('centred');
}

const SPREAD_MAX=64;
/* Whatever was just opened is aimed at again here, at the end, because this is
   where the layout stops moving. */
/* A grid of boxes shares the screen with whatever else is on it, and gives up
   room until it has none left to give. "None left" was written as
   min-height:min-content, which Safari does not honour on a flex item — so on a
   phone, and on a tablet held sideways, the boxes were squeezed past their own
   content and painted over the rotation under them. The minimum is measured
   instead and pinned in pixels, which every engine obeys: past that point the
   screen scrolls rather than the boxes shrinking into each other. */
const LINHAS_TRAVADAS='#panel-row,#pag-row,#fam-row,#ear-optbox-row';
function travaCaixas(){
  document.querySelectorAll(LINHAS_TRAVADAS).forEach(row=>{
    if(!row.offsetParent||!row.children.length){row.style.minHeight='';return;}
    const rows=row.style.gridAutoRows,cresce=row.style.flexGrow;
    /* Growing has to be turned off as well as the floor taken away, or what is
       measured is the room it was given and not the room it needs. */
    row.style.minHeight='0px';
    row.style.flexGrow='0';
    row.style.gridAutoRows='min-content';
    const h=row.scrollHeight;
    row.style.gridAutoRows=rows;
    row.style.flexGrow=cresce;
    row.style.minHeight=h>0?h+'px':'';
    /* And if a box still cannot fit its own words — two lines where the
       measurement counted one — the row takes the difference. Line by line of
       the grid, not once for the whole of it: in Portuguese two of the
       metronome's ten boxes want a second line, and adding those three pixels
       to the row added them once while five lines of boxes each needed them.
       "Mudança de andamento" and "Compasso de entrada" were reading with the
       tail of the second line cut. */
    const cs=getComputedStyle(row);
    const cols=Math.max(1,(cs.gridTemplateColumns||'').split(/\s+/).filter(Boolean).length);
    const gap=parseFloat(cs.rowGap)||0;
    const filhos=[...row.children].filter(c=>c.getClientRects().length);
    let precisa=0;
    for(let i=0;i<filhos.length;i+=cols){
      let alt=0;
      for(let j=i;j<Math.min(i+cols,filhos.length);j++){
        const c=filhos[j];
        // the content it needs, plus whatever its own border takes
        alt=Math.max(alt,c.scrollHeight+(c.offsetHeight-c.clientHeight));
      }
      precisa+=alt;
    }
    if(filhos.length)precisa+=gap*(Math.ceil(filhos.length/cols)-1);
    if(precisa>h+1)row.style.minHeight=Math.ceil(precisa)+'px';
  });
  travaBlocos();
}
/* Holding the row to its minimum only moved the crush up a level: the block
   around it went on shrinking, and the row — which now would not — spilled out
   of it and over the rotation. So the way up is held to its minimum too, and
   the screen scrolls, which is what a screen with more on it than fits does.
   It was done only where the rotation was on the screen, on the reasoning that
   everywhere else the panels have room and a floor nobody needs is a floor that
   can go wrong. That reasoning was wrong: on a 320x568 phone the Scales panel
   was clipping its own Clear in half with the rotation nowhere in sight. So the
   question asked is the one that matters — is anything being cut off? — and the
   floors go down wherever the answer is yes, whatever is doing the cutting. */
/* Text that is meant to stop at one line says so, and a line cut on purpose is
   not something being cut off. */
function estaACortar(sc){
  const els=sc.querySelectorAll('.sec-body,.panel,details.sec,.btn-wrap,.root-box,.panel-box');
  for(const el of els){
    if(!el.offsetParent)continue;
    const cs=getComputedStyle(el);
    if(cs.overflowY!=='hidden'&&cs.overflowY!=='clip')continue;
    if(cs.webkitLineClamp&&cs.webkitLineClamp!=='none')continue;
    if(el.scrollHeight>el.clientHeight+1)return true;
  }
  return false;
}
function travaBlocos(){
  const sc=document.getElementById('scroll-area');
  document.querySelectorAll('[data-travado]').forEach(e=>{
    e.style.minHeight='';e.removeAttribute('data-travado');});
  if(!sc)return;
  const rot=document.getElementById('rotation-panel');
  const comRotacao=!!(rot&&rot.offsetParent);
  if(!comRotacao&&!estaACortar(sc))return;
  /* From the inside out: a box only knows how tall it has to be once the boxes
     inside it have said so. Every level between a row and the screen counts —
     one of them, the scale panel's own wrapper, clips what it cannot fit, which
     is why the boxes did not spill but simply went out of reach. */
  const alvos=new Set();
  document.querySelectorAll(LINHAS_TRAVADAS).forEach(row=>{
    if(!row.offsetParent)return;
    let el=row.parentElement;
    while(el&&el!==sc&&el!==document.body){alvos.add(el);el=el.parentElement;}
  });
  /* The panel itself counts, not only its body: in Free the notes' own panel is
     the box that clips, and it is neither a body nor a child of the screen, so
     nothing held it and the last row of notes was cut through the middle. */
  sc.querySelectorAll('details.sec,.sec-body,.panel').forEach(e=>alvos.add(e));
  [...sc.children].forEach(e=>alvos.add(e));
  /* The rows themselves belong to travaCaixas and are not touched here. It
     measured one of them as needing five pixels more than its own boxes had
     been given — a name on two lines where one had been counted — and this ran
     straight after and pinned the row to the height it was already at, which
     put the five pixels back. Range & Direction and Practice Progressions were
     reading with the foot of their second line shaved off. */
  const fundo=[...alvos].filter(el=>el&&(!rot||(el!==rot&&!rot.contains(el)))&&el.offsetParent
      &&!el.matches(LINHAS_TRAVADAS))
    .map(el=>{let d=0,p=el;while(p){d++;p=p.parentElement;}return [d,el];})
    .sort((a,b)=>b[0]-a[0]);
  /* The floor has to leave room for the last thing standing on it. A box's
     scrollHeight stops at its last child's border, so a Clear at the foot of a
     panel ended exactly on the edge — glued to the rotation under it, and with
     its own bottom line shaved off by a wrapper that clips. Its margin is
     counted in. */
  const margemFinal=el=>{
    const filhos=[...el.children].filter(c=>c.getClientRects().length);
    const ult=filhos[filhos.length-1];
    return ult?(parseFloat(getComputedStyle(ult).marginBottom)||0):0;
  };
  fundo.forEach(([,el])=>{
    el.style.minHeight='0px';
    const h=el.scrollHeight+margemFinal(el);
    if(h>0){el.style.minHeight=h+'px';el.setAttribute('data-travado','1');}
    else el.style.minHeight='';
  });
  /* Once, and then again: given its floor, a box can lay its contents out
     differently — a row of buttons that wraps, a line of text that no longer
     does — and come out a few pixels taller than it measured. Two passes settle
     it; a third has never had anything to do. */
  for(let volta=0;volta<2;volta++){
    let mexeu=false;
    fundo.forEach(([,el])=>{
      if(el.scrollHeight>el.clientHeight+1){el.style.minHeight=el.scrollHeight+'px';mexeu=true;}
    });
    if(!mexeu)break;
  }
}
var travaPendente=0;
function travaCaixasSoon(){
  if(travaPendente)return;
  travaPendente=setTimeout(()=>{travaPendente=0;travaCaixas();},0);
}
function spreadPanels(){shareOutRoom();travaCaixas();bringRevealed();}
function shareOutRoom(){
  const sc=document.getElementById('scroll-area');
  if(!sc)return;
  /* Where the reader is looking is not this function's business. Clearing and
     re-setting the margins moves boxes above the viewport, and the browser
     compensates by nudging the scroll — a few pixels each time, which was
     nothing until the note readout started calling this on every note and the
     page walked upwards while somebody was playing. Put back exactly where it
     was, unless the content genuinely got shorter than the position. */
  fitNoteGrids();                  // a grid just unfolded has a width for the first time
  const wasAt=sc.scrollTop;
  // the tuner's two blocks are panels rather than folding sections, and they
  // should share the room the same way
  // folding sections, the tuner's two blocks, and the drone's grid of notes:
  // whatever reads as a block on the screen
  /* Single or Study list governs every panel below it, so it belongs to what is
     above rather than floating between the two. It joins the blocks that share
     out the spare room, which puts the room UNDER it — and Exercises gives up
     its own share, so the row stays against it instead of being pushed away by
     the very room there was to spare. */
  const cards=[...sc.querySelectorAll(
      'details.sec,#tuner-section>.panel,#drone-section,#listmode-row')]
    .filter(d=>d.offsetParent);
  cards.forEach(c=>c.style.marginBottom='');
  // Metro centres itself instead; adding margins there would push it off centre
  centreMetro();
  /* Putting the reader back where they were is right when the layout changed
     under them, and wrong while a panel they just opened is on its way to the
     middle: this pinned the list at whatever the smooth scroll had reached when
     the margins were worked out, which left the panel halfway off the top. A
     reveal in progress owns the scroll; this stands back and lets the aim at
     the end of spreadPanels finish the job. */
  const keepPlace=()=>{
    if(revealFor)return;
    const most=Math.max(0,sc.scrollHeight-sc.clientHeight);
    const want=Math.min(wasAt,most);
    if(Math.abs(sc.scrollTop-want)>0.5)sc.scrollTop=want;
  };
  if(sc.classList.contains('centred')){keepPlace();return;}
  if(cards.length<2){keepPlace();return;}
  /* Where the content really ends is a harder question than it looks: the last
     margin sits outside every box, and a margin inside a plain wrapper collapses
     through it, so no element's bottom edge is the answer. An empty line at the
     very end is, though — whatever the margins do, it is under all of them. */
  let probe=document.getElementById('fill-probe');
  if(!probe){probe=document.createElement('div');probe.id='fill-probe';probe.style.height='0';}
  if(probe.parentNode!==sc||probe.nextSibling)sc.appendChild(probe);
  const floor=sc.getBoundingClientRect().bottom
    -(parseFloat(getComputedStyle(sc).paddingBottom)||0);
  const reach=()=>probe.getBoundingClientRect().top;
  // a few pixels held back, or filling it exactly starts the scrollbar
  let spare=floor-reach()-2;
  /* The gap under the last block is there to keep the status line off it, but a
     small overflow is worth more than that gap: give it up before scrolling. */
  if(spare<0){
    const last=cards[cards.length-1];
    const mb=parseFloat(getComputedStyle(last).marginBottom);
    last.style.marginBottom=Math.max(0,mb+spare)+'px';
    spare=floor-reach()-2;
  }
  if(spare<=1){keepPlace();return;}
  const takers=cards.slice(0,-1).filter(c=>c.id!=='sec-exercises');
  if(!takers.length){keepPlace();return;}
  const extra=Math.min(SPREAD_MAX,spare/takers.length);
  takers.forEach(c=>{
    c.style.marginBottom=(parseFloat(getComputedStyle(c).marginBottom)+extra)+'px';
  });
  keepPlace();
}
/* Turning the phone changes the height, the width, which layout the media
   queries choose and — on iOS — when the browser's own bars come and go. The
   size settles a little after the event, and Safari can leave the old frame on
   the screen until something makes it paint again, so this waits for the dust,
   lays out again, and nudges it into repainting. */
/* The one number the frame is built on. visualViewport is what the browser is
   actually showing, which on iOS is not always what innerHeight claims. */
function measureViewport(){
  const vv=window.visualViewport;
  const h=Math.round(vv?vv.height:window.innerHeight);
  if(h>200)document.documentElement.style.setProperty('--app-h',h+'px');
}
/* The name of the app is one word that cannot wrap and must not be cut, and no
   set of breakpoints can promise that on a screen nobody has measured yet — a
   longer system font, a larger text setting, a phone narrower than the ones on
   the list. So it is measured: the CSS size is the size it wants, and this
   takes it down only as far as it has to go, a point at a time. */
const WORDMARK_MIN=13;
function fitWordmark(){
  const w=document.querySelector('.wordmark'),h=document.querySelector('.header');
  if(!w||!h)return;
  h.style.removeProperty('--wordmark-fit');
  w.style.fontSize='';
  const room=()=>w.clientWidth-w.scrollWidth;
  if(room()>=0)return;                       // it already fits at its own size
  let size=parseFloat(getComputedStyle(w).fontSize)||23;
  while(size>WORDMARK_MIN&&room()<0){
    size-=0.5;
    w.style.fontSize=size+'px';
  }
}

/* The octave stepper, in one place, because how wide it is decides how many
   notes fit across and that has to be measured from the real thing. */
/* The octave, on the right of the note and standing up: an arrow above the
   number and an arrow below it, each in a box of its own and big enough to hit
   without looking. Plus and minus said arithmetic; an arrow says which way the
   note goes. A note that is not chosen has no octave to set, so it has nothing
   there — and the empty column on the other side is what keeps its name in the
   middle of the button rather than in the middle of what is left of it. */
/* The octave: the number joined to the note it belongs to, and the two arrows
   as the two halves of a column beside them. They were three small things in a
   stack, the arrows a few pixels from the number they moved — now each arrow is
   half the height of the button and the number is out of their way, with the
   name. */
/* The note, standing up: an arrow over its name and an arrow under it, and the
   octave itself out to the right. No boxes — a box round an arrow that small is
   more box than arrow — and the arrows are drawn small with the room round them
   doing the catching. */
function noteInnerHTML(texto,on,val){
  return (on?'<button class="oct-btn" data-oct="1" aria-label="'+tr('oct.up','Octave up')+'">\u25B2</button>':'')+
    '<div class="note-name">'+texto+'</div>'+
    (on?'<button class="oct-btn" data-oct="-1" aria-label="'+tr('oct.down','Octave down')+'">\u25BC</button>'+
        '<span class="note-oct">'+val+'</span>':'');
}
/* How wide a note needs to be once it is ON. A note that is off is 40px; the
   moment it is armed the stepper appears and it becomes 92, and four of those
   do not fit a 320px phone. The grid was laid out for the narrow version and
   then clipped as soon as two notes were lit — worst in the drone, where notes
   are lit by definition. Measured, not written down: the width depends on the
   font, the language and the tier of padding in force. */
let noteCellNeed=0;
function measureNoteCell(force){
  if(noteCellNeed&&!force)return noteCellNeed;      // only the tier or the font can change it
  /* A hidden grid measures as nothing. Free's own grid sits after the drone's
     in the document, so measuring "the first one" from Free measured the
     drone's, found it hidden, and returned a zero that then said "no room to
     work with" and left the columns wherever they were. Measure one that is
     actually on the screen, and if none is, keep what was measured last. */
  const g=[...document.querySelectorAll('.note-grid')].find(x=>x.getClientRects().length);
  if(!g||!g.children.length)return noteCellNeed;
  const p=g.children[0].cloneNode(false);
  p.className='note-btn active';
  p.innerHTML=noteInnerHTML('C#',true,3);
  p.style.cssText='position:absolute;left:-9999px;top:0;width:max-content';
  g.appendChild(p);
  noteCellNeed=Math.ceil(p.getBoundingClientRect().width);
  p.remove();
  return noteCellNeed;
}
/* Four across where four across fits, fewer where it does not. minmax(0,1fr)
   so a track may be narrower than its contents rather than pushing the grid
   past the panel — belt as well as braces, since the count already prevents it.

   Six across sideways, where the shortage is height and not width. Four was a
   ceiling meant for a phone held upright, and laid on its side it turned the
   twelve notes into 198px slabs stacked three rows deep on a screen with room
   for two — the bottom row and everything under it cut off mid-button. Six
   leaves each note about 128 wide, which is still a target for a thumb. */
function fitNoteGrids(force){
  const need=measureNoteCell(force);
  if(!need)return;
  const deitado=matchMedia('(max-height:520px) and (orientation:landscape)').matches;
  /* Twelve across sideways, not six. Six put the notes in two rows, and two
     rows of notes on a phone 330 tall left each button 34px high with five
     things absolutely positioned inside it — the name, the octave, two arrows
     to change it, and the tonic badge — all landing on top of each other. A
     button that small is not a smaller button, it is an unusable one.

     Squeezing the height was the wrong move on a screen that is short and
     wide: one row uses the width, which is the thing there is plenty of. The
     line below is self-limiting — if twelve do not fit across, floor() hands
     back fewer and they wrap as before — so this is a ceiling, not an order. */
  const teto=deitado?12:4;
  document.querySelectorAll('.note-grid').forEach(g=>{
    const room=g.clientWidth;
    if(!room)return;                 // inside a panel that is still folded away
    const gap=parseFloat(getComputedStyle(g).gap)||7;
    const cols=Math.max(2,Math.min(teto,Math.floor((room+gap)/(need+gap))));
    g.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';
  });
}

/* The app's own row, sideways.

   Held sideways there is no height for a row of its own — that was the whole
   reason the page got its frame back — and hiding it took the name, the undo,
   the disk and the guide with it, which are exactly what you reach for while
   you are working. They do not need a row: the bar with the way back on it is
   already there, and its right-hand half is empty. So sideways the header goes
   and stands at the end of that bar, and costs nothing at all.

   Moved, not copied: one node, so the buttons keep their handlers, their state
   and their place in the tab order, and upright it goes back where it was. */
function arrumaCabecalho(){
  const cab=document.querySelector('.header'),
        bar=document.getElementById('mode-bar'),
        caixa=document.querySelector('.container');
  if(!cab||!bar||!caixa)return;
  const b=document.body.classList;
  const deitado=window.matchMedia('(max-height:520px) and (orientation:landscape)').matches
                &&!b.contains('home')&&!b.contains('ouvido')&&!b.contains('teclas');
  const naBarra=cab.parentElement===bar;
  if(deitado&&!naBarra){bar.appendChild(cab);b.add('cabeca-na-barra');}
  /* Back to the top of the container and not merely above the bar: the row of
     modes sits between the two, and put back by the bar the name came out
     under the six buttons on the home screen. */
  else if(!deitado&&naBarra){caixa.insertBefore(cab,caixa.firstChild);b.remove('cabeca-na-barra');}
}
function relayoutViewport(){
  measureViewport();
  if(typeof tecladoAfere==='function')tecladoAfere();
  arrumaCabecalho();
  fitWordmark();
  layoutAllBeats();
  gridifyAll();
  fitNoteGrids(true);
  spreadPanels();
  const sc=document.getElementById('scroll-area');
  if(sc){sc.style.overflowY='hidden';void sc.offsetHeight;sc.style.overflowY='';}
  const c=document.querySelector('.container');
  if(c){c.style.transform='translateZ(0)';requestAnimationFrame(()=>{c.style.transform='';});}
}
let viewportTimer=0;
function viewportChanged(){
  clearTimeout(viewportTimer);
  relayoutViewport();
  viewportTimer=setTimeout(relayoutViewport,250);
}
window.addEventListener('resize',viewportChanged);
window.addEventListener('orientationchange',viewportChanged);
if(window.visualViewport)window.visualViewport.addEventListener('resize',viewportChanged);
/* Coming back to a suspended app is the other moment iOS hands over a stale
   height, and the first paint is measured again twice as it settles. */
window.addEventListener('pageshow',viewportChanged);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)viewportChanged();});
measureViewport();
setTimeout(viewportChanged,250);
setTimeout(viewportChanged,1200);
/* The rows are rebuilt by a dozen different functions as the app runs, so rather
   than teaching each one, watch for children changing and re-measure. */
(function(){
  const obs=new MutationObserver(ms=>ms.forEach(m=>{
    if(m.target.classList&&(m.target.classList.contains('btn-wrap')||
       m.target.classList.contains('rot-chips')))gridify(m.target);
  }));
  document.querySelectorAll('.btn-wrap,.rot-chips').forEach(r=>obs.observe(r,{childList:true}));
  gridifyAll();
})();

/* ---------- the tuner ----------

   Pitch is found by the McLeod method: the normalised square difference of the
   signal against itself at every plausible lag, then the first peak that clears
   nine tenths of the best one, refined by a parabola through its neighbours.
   The first-peak rule is what keeps it off the octave below, which is the way
   autocorrelation fails.

   The signal is filtered and decimated before any of that. A double bass low E
   is 41 Hz and a five-string B is 31, so the window has to be long enough to
   hold three periods of 31 Hz — about 200 ms. At 48 kHz that is 9600 samples
   against 1500 lags, which is 14 million multiply-adds a frame and far too slow.
   Filtered to 1.6 kHz and decimated by six it becomes 1600 samples against 250
   lags: the same measurement for a fortieth of the work. Nothing above 1.6 kHz
   matters here — a fundamental that high is not what anyone tunes.            */

const TUNE_DECIM=6;          // 48 kHz -> 8 kHz, plenty for a 2 kHz fundamental
const TUNE_WIN=8192;         // 170 ms at 48 kHz
const TUNE_FMIN=27.5;        // A0, below the lowest string anyone tunes
const TUNE_FMAX=1400;
let TUNE_GATE=0.0004;        // near the floor; clarity does the real deciding
let TUNE_CLARITY=0.25;    // measured: no false note in 50 looks at pink noise up to -24 dB
let micStream=null,micNode=null,micAnalyser=null,micRaf=0;
let tuneBuf=null,tuneDown=null,tuneNsdf=null;
let strobePhase=0,strobeLast=0;
let tuneHist=[];             // recent readings, for a median that ignores a stray
let tuneSmooth=null;         // the needle's own position, eased

function a4(){return state.tunerA4||440;}
// midi 69 is A4 by definition, so the reference moves the whole grid with it
function freqOfMidi(m){return a4()*Math.pow(2,(m-69)/12)*Math.pow(2,tempOffset(m)/1200);}
// naming the nearest note stays on the even grid: a temperament shifts where a
// note IS, not which note you are nearest to
function midiOfFreq(f){return 69+12*Math.log2(f/a4());}

/* One frame: returns the fundamental in Hz, or null if there is nothing to hear. */
function detectPitch(){
  if(!micAnalyser)return null;
  if(!tuneBuf)tuneBuf=new Float32Array(TUNE_WIN);
  micAnalyser.getFloatTimeDomainData(tuneBuf);
  const sr=audioCtx.sampleRate, dsr=sr/TUNE_DECIM;
  const n=Math.floor(TUNE_WIN/TUNE_DECIM);
  if(!tuneDown||tuneDown.length!==n)tuneDown=new Float32Array(n);
  // decimate by averaging, which is also a crude low-pass on top of the filter
  let sum2=0;
  for(let i=0;i<n;i++){
    let a=0;
    for(let k=0;k<TUNE_DECIM;k++)a+=tuneBuf[i*TUNE_DECIM+k];
    const v=a/TUNE_DECIM;
    tuneDown[i]=v;sum2+=v*v;
  }
  const rms=Math.sqrt(sum2/n);
  /* The measurement itself does not care how loud you are — the normalisation is
     the whole point of the method — so this gate exists only to keep the room's
     own noise from being answered. It was set at 0.004, which threw away a note
     twenty decibels above the noise floor for no reason. What decides whether
     there is a note is the clarity below, not the volume. */
  if(rms<TUNE_GATE)return null;
  // remove the mean: a DC offset makes every lag look correlated
  let mean=0;for(let i=0;i<n;i++)mean+=tuneDown[i];
  mean/=n;for(let i=0;i<n;i++)tuneDown[i]-=mean;

  const minLag=Math.max(2,Math.floor(dsr/TUNE_FMAX));
  const maxLag=Math.min(n-1,Math.ceil(dsr/TUNE_FMIN));
  if(!tuneNsdf||tuneNsdf.length<maxLag+1)tuneNsdf=new Float32Array(maxLag+1);
  let best=0;
  for(let tau=minLag;tau<=maxLag;tau++){
    let acf=0,div=0;
    const lim=n-tau;
    for(let i=0;i<lim;i++){
      const a=tuneDown[i],b=tuneDown[i+tau];
      acf+=a*b;div+=a*a+b*b;
    }
    const v=div>0?2*acf/div:0;                    // McLeod's normalisation
    tuneNsdf[tau]=v;
    if(v>best)best=v;
  }
  if(best<TUNE_CLARITY)return null;                // nothing periodic enough
  // the first peak that clears nine tenths of the best: this is the step that
  // stops it answering with the octave below
  const thresh=best*0.9;
  let pick=-1;
  for(let tau=minLag+1;tau<maxLag;tau++){
    if(tuneNsdf[tau]>tuneNsdf[tau-1]&&tuneNsdf[tau]>=tuneNsdf[tau+1]&&tuneNsdf[tau]>=thresh){pick=tau;break;}
  }
  if(pick<0)return null;
  // a parabola through the peak and its neighbours: the true lag is between samples
  const y0=tuneNsdf[pick-1],y1=tuneNsdf[pick],y2=tuneNsdf[pick+1];
  const den=y0-2*y1+y2;
  const adj=den?0.5*(y0-y2)/den:0;
  const coarse=dsr/(pick+adj);
  if(!(coarse>=TUNE_FMIN&&coarse<=TUNE_FMAX))return null;
  /* Decimating to 8 kHz costs resolution at the top: a 587 Hz period is only
     13 samples there, and a parabola through 13 samples was reading two cents
     off. So the period found on the cheap signal is used only to say WHERE to
     look, and the answer is measured again on the untouched 48 kHz buffer over
     a narrow band of lags around it. Full resolution everywhere, for a search
     of twenty-odd lags instead of fifteen hundred. */
  const fine=refineLag(tuneBuf,TUNE_WIN,sr/coarse,TUNE_DECIM+1);
  const f=fine?sr/fine:coarse;
  return (f>=TUNE_FMIN&&f<=TUNE_FMAX)?f:coarse;
}

/* The same normalised difference, at full rate, over a handful of lags. */
function refineLag(d,n,lag0,band){
  const lo=Math.max(2,Math.floor(lag0-band)),hi=Math.min(n-2,Math.ceil(lag0+band));
  if(hi<=lo+1)return 0;
  let mean=0;for(let i=0;i<n;i++)mean+=d[i];mean/=n;
  const vals=new Float32Array(hi-lo+1);
  let best=-2,bestLag=lo;
  for(let tau=lo;tau<=hi;tau++){
    let acf=0,div=0;const lim=n-tau;
    for(let i=0;i<lim;i++){
      const a=d[i]-mean,b=d[i+tau]-mean;
      acf+=a*b;div+=a*a+b*b;
    }
    const v=div>0?2*acf/div:0;
    vals[tau-lo]=v;
    if(v>best){best=v;bestLag=tau;}
  }
  const i=bestLag-lo;
  if(i>0&&i<vals.length-1){
    const y0=vals[i-1],y1=vals[i],y2=vals[i+1],den=y0-2*y1+y2;
    if(den)return bestLag+0.5*(y0-y2)/den;
  }
  return bestLag;
}

async function startTuner(){
  try{
    // said before the context is touched, so nothing claims playback first
    wantMic=true;
    initAudio();
    /* Noise suppression and echo cancellation are refused: both reshape the
       spectrum, and a sustained note is exactly what they are built to treat as
       something to remove. Automatic gain is allowed, and was not before — it
       only scales, and this measurement does not care how loud you are, so it
       can lift a quiet instrument without touching the answer. */
    const want={audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}};
    try{
      micStream=await navigator.mediaDevices.getUserMedia(want);
    }catch(first){
      /* One more try with no session asked for at all. Setting a session type is
         what broke this in the first place, and a browser that refuses capture
         inside the one we asked for may still allow it inside the one it would
         have chosen itself. Cheap, and it is the difference between a tuner that
         works and a message the player cannot act on. */
      try{
        const sess=navigator.audioSession;
        if(sess)sess.type='auto';
      }catch(e2){}
      micStream=await navigator.mediaDevices.getUserMedia(want);
    }
  }catch(e){
    wantMic=false;claimAudioSession();
    /* Refused, and there is no button to offer. The screen itself becomes the
       way back in — said in the message, and marked on the body so the panel
       knows it is now something to press. */
    document.body.classList.add('sem-micro');
    setStatus(tr('tuner.needMic','The tuner needs the microphone. Allow it, then tap the reading.'));
    renderTuner(null);
    return false;
  }
  document.body.classList.remove('sem-micro');
  micNode=audioCtx.createMediaStreamSource(micStream);
  // rumble out, everything above a fundamental out, then measure
  const hp=audioCtx.createBiquadFilter();hp.type='highpass';hp.frequency.value=22;
  const lp=audioCtx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1600;lp.Q.value=0.7;
  micAnalyser=audioCtx.createAnalyser();micAnalyser.fftSize=TUNE_WIN;
  micNode.connect(hp);hp.connect(lp);lp.connect(micAnalyser);
  tuneHist=[];tuneSmooth=null;strobeLast=0;
  setStatus('');
  tunerLoop();
  return true;
}
/* A tap on the reading, which only means anything when there is nothing being
   read: the microphone was refused and the player has just allowed it. */
function tunerToca(){
  if(state.mode!=='tuner'||micStream)return;
  startTuner();
}
function stopTuner(){
  document.body.classList.remove('sem-micro');
  if(micRaf)cancelAnimationFrame(micRaf);micRaf=0;
  if(micStream)micStream.getTracks().forEach(t=>t.stop());
  micStream=null;micNode=null;micAnalyser=null;
  // give the output-only session back, so the drone is heard on a silent phone
  wantMic=false;claimAudioSession();
  renderTuner(null);
}

function tunerLoop(){
  micRaf=requestAnimationFrame(tunerLoop);
  const f=detectPitch();
  // a median over the last few frames: one bad frame should not move the needle
  if(f){tuneHist.push(f);if(tuneHist.length>5)tuneHist.shift();}
  else tuneHist=[];
  let show=null;
  if(tuneHist.length>=3){
    const srt=tuneHist.slice().sort((a,b)=>a-b);
    show=srt[srt.length>>1];
  }
  renderTuner(show);
}

let faceVerdeAte=0;   // see the hold in renderTuner
function renderTuner(f){
  const noteEl=document.getElementById('tuner-note');
  const centsEl=document.getElementById('tuner-cents');
  const hzEl=document.getElementById('tuner-hz');
  const needle=document.getElementById('tuner-needle');
  /* The whole face goes green when it is in tune, not just the note on it.
     Carl, 29-12-2026: "é melhor para ver ao longe" — and that is the case:
     the phone is on a stand an arm away and the player is looking down at
     their hands, so what reaches them is a colour filling the corner of their
     eye, not a reading they would have to stop and focus on. */
  const face=document.querySelector('.tuner-panel');
  if(!noteEl)return;
  if(f===null){
    noteEl.textContent='—';noteEl.classList.remove('in-tune');
    face&&face.classList.remove('in-tune');faceVerdeAte=0;
    centsEl.textContent='';centsEl.classList.remove('in-tune');
    /* Not listening, in a mode that listens from the moment you arrive, means
       the microphone was refused — so the line says what to do about it rather
       than naming a button that is no longer there. */
    hzEl.textContent=micStream?tr('tuner.listening','listening for a note')
                              :tr('tuner.press','tap the reading to listen');
    needle.style.left='50%';needle.classList.remove('in-tune');needle.classList.add('parado');
    drawStrobe(0,false);
    return;
  }
  // which note: the nearest, or the one you locked it to
  const midi=Math.round(midiOfFreq(f));
  const target=freqOfMidi(midi);
  const cents=1200*Math.log2(f/target);
  const clamped=Math.max(-50,Math.min(50,cents));
  tuneSmooth=tuneSmooth===null?clamped:tuneSmooth+(clamped-tuneSmooth)*0.35;
  const inTune=Math.abs(cents)<2;
  noteEl.innerHTML=noteNameOfMidi(midi)+'<span class="oct">'+(Math.floor(midi/12)-1)+'</span>';
  noteEl.classList.toggle('in-tune',inTune);
  /* The face holds its green a third of a second past the last good reading.
     The note and the needle may flicker — they are small and you are reading
     them — but a whole dial is most of the screen, and |cents|<2 on a real
     note played by a real person crosses back and forth several times a
     second. Flashing a screen that size at that rate is unpleasant to watch
     and worse than unpleasant for some people. The hold costs nothing: a
     third of a second after you actually lose the pitch, the colour goes. */
  if(inTune)faceVerdeAte=performance.now()+350;
  face&&face.classList.toggle('in-tune',performance.now()<faceVerdeAte);
  /* The line under the note is the second thing read on this screen and it was
     the one piece of the tuner still speaking English in every language. */
  centsEl.textContent=tr('tuner.cents','{n} cents',{n:(cents>0?'+':'')+cents.toFixed(1)})+
    (Math.abs(cents)>50?'  ·  '+tr('tuner.farOff','a long way off'):'');
  centsEl.classList.toggle('in-tune',inTune);
  hzEl.textContent=tr('tuner.hzLine','{heard} Hz   ·   {wanted} Hz wanted',
    {heard:f.toFixed(2),wanted:target.toFixed(2)});
  needle.style.left=(50+tuneSmooth)+'%';
  needle.classList.remove('parado');
  needle.classList.toggle('in-tune',inTune);
  drawStrobe(f-target,inTune);
}

// Sharps and flats as the rest of the app spells them: flats, and F# for the one
// the app has always shown sharp.
/* The tuner named its notes in letters and nothing else, whatever the rest of
   the app was calling them: with Dó Ré Mi chosen, every panel said Dó and the
   tuner said C. It uses the app's own spelling now — the same twelve, written
   the way the setting asks for. */
const TUNER_STEPS=[[0,0],[1,-1],[1,0],[2,-1],[2,0],[3,0],[3,1],[4,0],[5,-1],[5,0],[6,-1],[6,0]];
function tunerNames(){return TUNER_STEPS.map(([l,a])=>noteText(l,a));}
function noteNameOfMidi(m){return tunerNames()[((m%12)+12)%12];}

/* The strobe. Stripes drift at the beat frequency between what is played and
   what is wanted: still means right, and the direction is the direction of the
   error. A quarter of a cent at A4 is a tenth of a hertz, which is one turn
   every ten seconds — visible, where a needle would not have moved. */
function drawStrobe(errHz,inTune){
  const c=document.getElementById('tuner-strobe');
  if(!c)return;
  const w=c.clientWidth||300,h=c.height;
  if(c.width!==w)c.width=w;
  const g=c.getContext('2d');
  const now=performance.now();
  const dt=strobeLast?Math.min(0.1,(now-strobeLast)/1000):0;
  strobeLast=now;
  strobePhase+=errHz*dt;                    // cycles of drift
  const cs=getComputedStyle(document.documentElement);
  g.clearRect(0,0,w,h);
  const bars=12,bw=w/bars;
  /* The stripes under the needle are the fine reading, so they say the same
     thing it does: the bright green the moment it is in tune, and the quiet ink
     of the page while it is not — the red is the needle's alone, or the whole
     panel shouts. */
  g.fillStyle=(inTune?cs.getPropertyValue('--afina-bem'):cs.getPropertyValue('--text2')).trim();
  const off=((strobePhase%1)+1)%1;
  for(let i=0;i<=bars;i++){
    const x=((i+off)%(bars+1))*bw;
    g.globalAlpha=inTune?0.95:0.5;
    g.fillRect(x,6,bw*0.5,h-12);
  }
  g.globalAlpha=1;
}

/* ---------- temperaments ----------

   Each is twelve deviations from equal temperament, in cents, counted from the
   key. The first two are computed from their own ratios rather than typed from
   memory, so they can be checked against the intervals they claim: a just major
   third must come out 13.69 cents flat of equal, a Pythagorean fifth 1.96 sharp.
   The last two are historical recipes and are given as their published cents.

   They are anchored on the KEY, not on A. That is what a temperament means: say
   just intonation in C and the C is the note everything else is made pure
   against, so an A in the key of C really does sit fifteen cents under an equal
   A — that is not an error to correct, it is the reading. Reference A4 keeps its
   own job, which is to place the equal grid the deviations are counted from.

   Anchoring on A instead was tried first, so that 440 would always read 440. It
   transposes the whole temperament by whatever the key's own A happens to be —
   fifteen cents, in C — and every interval comes out wrong. */
const RATIO_JUST=[1,16/15,9/8,6/5,5/4,4/3,45/32,3/2,8/5,5/3,9/5,15/8];
const RATIO_PYTH=[1,256/243,9/8,32/27,81/64,4/3,729/512,3/2,128/81,27/16,16/9,243/128];
const centsOfRatios=r=>r.map((x,i)=>1200*Math.log2(x)-100*i);
const TEMPERAMENTS=[
  {k:'equal', label:'Equal',        dev:new Array(12).fill(0)},
  {k:'just',  label:'Just',         dev:centsOfRatios(RATIO_JUST)},
  {k:'pyth',  label:'Pythagorean',  dev:centsOfRatios(RATIO_PYTH)},
  // quarter-comma meantone: pure major thirds, the fifth narrowed by a quarter comma
  {k:'mean',  label:'Meantone',     dev:[0,76.049,193.157,310.265,386.314,503.422,
                                         579.471,696.579,772.627,889.735,1006.843,1082.892]
                                        .map((c,i)=>c-100*i)},
  // Werckmeister III, the best known of the well temperaments
  {k:'werck', label:'Werckmeister', dev:[0,90.225,192.180,294.135,390.225,498.045,
                                         588.270,696.090,792.180,888.270,996.090,1092.180]
                                        .map((c,i)=>c-100*i)},
];
function tempTable(){
  const t=TEMPERAMENTS.find(x=>x.k===(state.tunerTemp||'equal'))||TEMPERAMENTS[0];
  return t.dev;
}
// how far this note sits from its equal-tempered place
function tempOffset(midi){
  const dev=tempTable();
  if(!dev.some(v=>v))return 0;
  const key=state.tunerKey||0;                       // 0 = C
  return dev[((((midi%12)+12)%12-key)%12+12)%12];
}

/* The whole range a tuner is ever asked for, reachable a hertz at a time, and
   the settings that are actually asked for as a tap. Two selects were the last
   drop-downs in the app's own screens: a menu is a list you read, and this is a
   number you know the value of before you look. */
const TUNER_A4_MIN=415,TUNER_A4_MAX=466;
const TUNER_A4_COMUNS=[415,430,432,435,438,440,441,442,443,444,445,446];
let tunerPag=null;
const TUNER_PAGS=[
  {k:'a4',  nome:()=>tr('reference-a4','Reference A4'),diz:()=>a4()+' Hz'},
  {k:'temp',nome:()=>tr('temperament','Temperament'),
   diz:()=>{const t=TEMPERAMENTS.find(x=>x.k===(state.tunerTemp||'equal'))||TEMPERAMENTS[0];
            return lab('temp',t.k,t.label);}},
];
function tunerNomeDaPagina(){
  const d=TUNER_PAGS.find(x=>x.k===tunerPag);
  return d?soTexto(d.nome()):'';
}
function tunerAbre(k){
  tunerPag=k;
  buildTunerControls();pintaCasa();
  const sc=document.getElementById('scroll-area');
  if(sc)sc.scrollTop=0;
}
function tunerFecha(){
  if(!tunerPag)return;
  tunerPag=null;
  buildTunerControls();pintaCasa();
}
function setA4(h){
  state.tunerA4=Math.max(TUNER_A4_MIN,Math.min(TUNER_A4_MAX,Math.round(h)));
  buildTunerControls();
}
function tunerBotao(host,label,ligado,acao,klass){
  const b=document.createElement('button');
  b.className=(klass||'pick-btn')+(ligado?' active':'');
  b.type='button';b.textContent=label;b.onclick=acao;
  host.appendChild(b);
  return b;
}
function buildTunerA4(host){
  const linha=document.createElement('div');linha.className='tuner-a4-now';
  const menos=document.createElement('button');menos.type='button';menos.textContent='−';
  menos.setAttribute('aria-label',tr('tuner.a4Down','One hertz lower'));
  menos.onclick=()=>setA4(a4()-1);
  const val=document.createElement('div');val.className='val';
  val.innerHTML='<span>'+a4()+'</span><small>'+tr('hz','Hz')+'</small>';
  const mais=document.createElement('button');mais.type='button';mais.textContent='+';
  mais.setAttribute('aria-label',tr('tuner.a4Up','One hertz higher'));
  mais.onclick=()=>setA4(a4()+1);
  linha.appendChild(menos);linha.appendChild(val);linha.appendChild(mais);
  host.appendChild(linha);
  const grid=document.createElement('div');grid.className='btn-wrap notas';
  TUNER_A4_COMUNS.forEach(h=>tunerBotao(grid,String(h),a4()===h,()=>setA4(h)));
  host.appendChild(grid);
}
function buildTunerTemp(host){
  const grid=document.createElement('div');grid.className='btn-wrap';
  TEMPERAMENTS.forEach(x=>tunerBotao(grid,lab('temp',x.k,x.label),
    (state.tunerTemp||'equal')===x.k,()=>{state.tunerTemp=x.k;buildTunerControls();}));
  host.appendChild(grid);
  // the key means nothing to equal temperament, where every note is the same
  if((state.tunerTemp||'equal')==='equal')return;
  const rot=document.createElement('div');rot.className='section-label';
  rot.textContent=tr('tuner.tempKey','Built on');
  host.appendChild(rot);
  const keys=document.createElement('div');keys.className='btn-wrap notas';
  tunerNames().forEach((n,i)=>tunerBotao(keys,n,(state.tunerKey||0)===i,
    ()=>{state.tunerKey=i;buildTunerControls();}));
  host.appendChild(keys);
  // say what it does, in the notes it does it to
  const parts=[];
  for(let pc=0;pc<12;pc++){
    const o=tempOffset(pc);
    if(Math.abs(o)>=0.5)parts.push(tunerNames()[pc]+' '+(o>0?'+':'')+o.toFixed(0));
  }
  const info=document.createElement('div');
  info.className='info-line tuner-devs';info.id='tuner-temp-info';
  // the words cost a line of their own on a phone; the signs say cents
  info.textContent=parts.join('  ');
  info.title=tr('tuner.centsFromEqual','cents away from equal temperament');
  host.appendChild(info);
}
function buildTunerControls(){
  const row=document.getElementById('tuner-box-row');
  const page=document.getElementById('tuner-page');
  if(!row||!page)return;
  row.innerHTML='';
  TUNER_PAGS.forEach(d=>{
    const b=document.createElement('button');
    b.className='panel-box';b.type='button';
    const nome=soTexto(d.nome());
    const t=document.createElement('span');t.textContent=nome;
    let diz='';try{diz=soTexto(d.diz());}catch(e){}
    b.setAttribute('aria-label',diz?nome+' — '+diz:nome);
    b.appendChild(t);
    b.onclick=()=>tunerAbre(d.k);
    row.appendChild(b);
  });
  page.innerHTML='';
  page.style.display=tunerPag?'':'none';
  if(tunerPag==='a4')buildTunerA4(page);
  else if(tunerPag==='temp')buildTunerTemp(page);
  /* The temperament's deviations are a line that comes and goes, so the room has
     to be shared out again — without this the spread stayed as it was. */
  spreadPanelsSoon();
}
/* ---------- the keyboard ----------
   The one screen in the app you play. Everything else here schedules notes
   against a clock; a key is the opposite of that — it sounds at the instant the
   finger lands, and stops when it leaves. So nothing on this screen goes
   through the scheduler, and the sound is made before the key is lit.

   What it is worth, in an app for practising: finding a note you are trying to
   hear, checking a scale against the drone, or playing over the metronome. Not
   a stage instrument — a browser's audio path costs some tens of milliseconds
   whatever we do, and that is the one number here we cannot argue with. */
let teclaPag=null;                  // the voice page, while it is open
/* The first key on the screen, as an absolute semitone. It used to be an
   octave number and the keyboard always began on C — which is fine until you
   want F to F, and then there is no way to ask for it. */
let teclaBase=0;                    // set once the note names exist
const TECLA_OCT_MIN=1,TECLA_OCT_MAX=6;
const BRANCAS=[0,2,4,5,7,9,11];     // semitones of the white keys of an octave
const TECLA_NATURAIS=[0,2,4,5,7,9,11];
function teclaBranca(sem){return BRANCAS.indexOf(((sem%12)+12)%12)>=0;}
/* The stretch is kept inside the range the app plays in, whole. */
function tecladoClampa(base,oitavas){
  const lo=semitone('C',TECLA_OCT_MIN);
  const hi=semitone('B',TECLA_OCT_MAX)-oitavas*12;
  return Math.max(lo,Math.min(hi,base));
}
let teclasVivas={};                 // semitone -> the voice sounding it
let teclasDedos={};                 // pointerId -> semitone
let teclaOitavasFeitas=0;           // how many octaves the board was drawn with
let teclaDeitadoFeito=null;         // and which way round the screen was
let teclaMapa=[];                   // where every key is, blacks first

/* How many octaves are on the screen: one held upright, two held sideways, and
   that is the whole rule. It used to be worked out from the width — as many
   octaves as would fit at 44px a key — which gave a tablet three of them
   sideways and two upright, and three octaves on a tablet is a row of keys too
   narrow to play rather than a bigger instrument. Two wide ones beat three thin
   ones; the range is a tap on the arrows away. */
function teclaDeitado(){return innerWidth>innerHeight;}
function tecladoOitavas(){
  const b=document.getElementById('keys-board');
  const w=b?b.clientWidth:0;
  if(w&&w<240)return 1;                   // narrower than seven keys can bear
  if(!teclaDeitado())return 1;            // upright there is room for one, and one is right
  return (state.keyOctaves|0)===1?1:2;    // sideways it is his to choose
}
function tecladoEntra(){
  teclaPag=null;
  if(!teclaBase)teclaBase=semitone('C',3);
  tecladoSilencia();
  const t=state.keyTimbre||DEFAULT_KEYS;
  if(isSampled(t)&&!samplerReady(t)&&!samplerFor(t).loading&&(audioCtx||houveGesto))loadSampler(t);
}
function tecladoFechaPag(){
  if(!teclaPag)return;
  teclaPag=null;
  buildTeclado();pintaCasa();
}
function tecladoAbrePag(k){
  teclaPag=k;
  buildTeclado();pintaCasa();
}
/* One voice, held until the finger leaves. The sampled instruments are played
   through the same library the rest of the app uses; the two that loop hold the
   note for as long as it is wanted, and the ones that decay do what the
   instrument does. The vibraphone is struck rather than held — a bar rings past
   the hand, which is the sound. */
function tecladoVoz(sem){
  if(!audioCtx)return null;
  const now=audioCtx.currentTime;
  const k=state.timbre;
  if(isSampled(k)){
    const S=samplerFor(k),spec=SAMPLED[k];
    /* The voice may still be arriving — the piano is a file, and the first press
       can be quicker than the network. It used to give nothing at all, silently.
       The key is remembered instead: the load is asked for, and when it lands
       the note speaks if the finger is still on it. */
    if(!S.ready){
      let vivo=true;
      loadSampler(k,()=>{
        if(!vivo||state.timbre!==k)return;
        const v=tecladoVoz(sem);
        if(v)teclasVivas[sem]=v;
      });
      return {parar:()=>{vivo=false;}};
    }
    const q=sampleFor(k,sem+12);
    if(!q)return null;
    const n=S.inst.play(q.name,now,{gain:spec.gain,cents:q.cents,loop:!!spec.loopForDrone});
    /* Which of the two ways a note can end actually ended it: the recording
       running out, or something letting the key go. Only told apart here. */
    /* The end belongs to the source and not to what play() hands back, which
       is the gain node it was wired into. */
    if(n&&n.source&&diagLinhas!==false){
      let largada=false;
      try{n.source.onended=()=>{
        if(!largada)diag('A GRAVACAO ACABOU SOZINHA: '+q.name+' ('+diagNome(sem)+')');
      };}catch(e){}
      return {parar:()=>{largada=true;try{n.stop(audioCtx.currentTime+0.06);}catch(e){}}};
    }
    return {parar:()=>{try{n&&n.stop(audioCtx.currentTime+0.06);}catch(e){}}};
  }
  if(k==='vibraphone'){
    /* Held, the bar rings its own four seconds. Let go, it is damped — which is
       what the pedal does on the instrument, and without it there was no such
       thing as a short note: every tap rang for four seconds and the next one
       was played over the last. The damp is a fifth of a second, not a cut: a
       hand laid on a bar takes a moment, and a sine stopped dead is a click. */
    const saco=[];
    buildVibraphone(freqOf(sem),now,saco,4);
    return {parar:()=>{
      const t=audioCtx.currentTime;
      saco.forEach(n=>{
        try{
          if(n.gain){
            /* Read the value first, then cancel: the bar is decaying under a
               setTargetAtTime whose target is silence, and cancelAndHold in the
               middle of one of those lands on the target rather than on where
               the sound actually is — which damped the note in a millisecond
               and put a click where the damp should be. */
            const v=n.gain.value;
            n.gain.cancelScheduledValues(t);
            n.gain.setValueAtTime(v,t);
            n.gain.linearRampToValueAtTime(0,t+0.2);
          } else if(n.stop)n.stop(t+0.24);
        }catch(e){}
      });
    }};
  }
  const osc=audioCtx.createOscillator();
  osc.type=oscType();
  osc.frequency.value=freqOf(sem);
  const g=audioCtx.createGain();
  g.gain.setValueAtTime(0,now);
  g.gain.linearRampToValueAtTime(0.5,now+0.012);
  osc.connect(g);g.connect(masterGain);osc.start(now);
  return {parar:()=>{
    const t=audioCtx.currentTime;
    try{
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value,t);
      g.gain.linearRampToValueAtTime(0,t+0.08);
      osc.stop(t+0.12);
    }catch(e){}
  }};
}
const DIAG_NOMES=['Do','Reb','Re','Mib','Mi','Fa','Fa#','Sol','Lab','La','Sib','Si'];
const diagNome=s=>DIAG_NOMES[((s%12)+12)%12]+Math.floor(s/12);
function tecladoLiga(sem){
  tecladoDesliga(sem);
  const v=tecladoVoz(sem);
  if(v)teclasVivas[sem]=v;
  diag('LIGA '+diagNome(sem)+'   a soar: '+Object.keys(teclasVivas).length+
       (audioCtx?'   audio='+audioCtx.state:'   sem audio'));
}
function tecladoDesliga(sem){
  const v=teclasVivas[sem];
  if(!v)return;
  delete teclasVivas[sem];
  v.parar();
  diag('desliga '+diagNome(sem)+'   ficam: '+Object.keys(teclasVivas).length);
}
function tecladoSilencia(){
  Object.keys(teclasVivas).forEach(s=>tecladoDesliga(+s));
  teclasDedos={};
  document.querySelectorAll('.key.soa').forEach(e=>e.classList.remove('soa'));
  if(typeof tecladoMostraNotas==='function')tecladoMostraNotas();
}
/* Sound first, light second: a key that lights before it speaks is a key that
   feels late even when it is not. */
function tecladoPressiona(el,id){
  const sem=+el.dataset.sem;
  if(!audioCtx){initAudio().then(()=>{if(teclasDedos[id]===sem)tecladoLiga(sem);});}
  else tecladoLiga(sem);
  teclasDedos[id]=sem;
  el.classList.add('soa');
}
function tecladoLarga(id){
  const sem=teclasDedos[id];
  if(sem===undefined)return;
  delete teclasDedos[id];
  if(Object.keys(teclasDedos).every(k=>teclasDedos[k]!==sem))tecladoDesliga(sem);
  const el=document.querySelector('.key[data-sem="'+sem+'"]');
  if(el&&Object.keys(teclasDedos).every(k=>teclasDedos[k]!==sem))el.classList.remove('soa');
}
/* While anything is held, the line over the keys says what is sounding — the
   chord under your hand, written out. Let go and it goes back to saying where
   the keyboard is. It is also the plainest answer to "is it hearing both
   fingers?": if two are down, two names are there. */
function tecladoMostraNotas(){
  const el=document.getElementById('keys-oct-now');
  if(!el)return;
  /* What the fingers are on, not what is already sounding: on the very first
     press the audio context is still waking, and a line that waits for the
     sound says nothing at the one moment you are looking at it. */
  const vistos={};
  Object.keys(teclasDedos).forEach(id=>{vistos[teclasDedos[id]]=1;});
  Object.keys(teclasVivas).forEach(sem=>{vistos[sem]=1;});
  const sems=Object.keys(vistos).map(Number).sort((a,b)=>a-b);
  if(!sems.length){el.textContent=el.dataset.repouso||'';return;}
  el.textContent=sems.map(s=>nameOf(s)).join(' ');
}
function tecladoOctMove(d){
  const n=tecladoClampa(teclaBase+d,tecladoOitavas());
  if(n===teclaBase)return;
  tecladoSilencia();
  teclaBase=n;
  buildTeclado();
}
function buildTeclado(){
  const board=document.getElementById('keys-board');
  const row=document.getElementById('keys-box-row');
  const page=document.getElementById('keys-page');
  if(!board||!row||!page)return;
  const oitavas=tecladoOitavas();
  teclaBase=tecladoClampa(teclaBase,oitavas);
  board.innerHTML='';
  /* An octave from F is F to F, not F to E: the stretch closes on the note it
     began on, an octave up. Ending a semitone short left the last black key
     hanging off the right edge with no white to sit against — which is what a
     keyboard that stops between two notes looks like. */
  const fim=teclaBase+oitavas*12;
  const brancas=[];
  for(let sem=teclaBase;sem<=fim;sem++){
    if(!teclaBranca(sem))continue;
    const b=document.createElement('button');
    /* The first key of each octave of the stretch wears its name with the
       octave number, so you can see where you are without counting. */
    const marca=((sem-teclaBase)%12)===0;
    b.className='key branca'+(marca?' raiz':'');
    b.type='button';
    b.dataset.sem=String(sem);
    b.textContent=bareName(((sem%12)+12)%12)+(marca?String(octOf(sem)):'');
    b.setAttribute('aria-label',nameOf(sem));
    board.appendChild(b);
    brancas.push({el:b,sem:sem});
  }
  /* The blacks are laid over the seam between two whites once the whites have a
     width — measured, because the width depends on how many octaves fitted. A
     black always follows a white a semitone below it, whatever note the stretch
     begins on. */
  requestAnimationFrame(()=>{
    board.querySelectorAll('.key.preta').forEach(e=>e.remove());
    if(!brancas.length||!board.offsetParent)return;   // nothing to measure against
    const larg=brancas[0].el.getBoundingClientRect().width;
    if(!larg)return;
    const base=board.getBoundingClientRect().left;
    /* A stretch that begins on a black key begins with half of it: the other
       half belongs over the white below, which is not on the screen. Drawn
       where it truly sits and cut by the edge of the board — the way a keyboard
       cropped at that note looks. */
    if(!teclaBranca(teclaBase)){
      const b0=document.createElement('button');
      b0.className='key preta';b0.type='button';
      b0.dataset.sem=String(teclaBase);
      b0.textContent=bareName(((teclaBase%12)+12)%12);
      b0.setAttribute('aria-label',nameOf(teclaBase));
      b0.style.width=Math.round(larg*0.6)+'px';
      b0.style.left=Math.round(-larg*0.28)+'px';
      // the half that shows is the half that carries the name
      b0.style.justifyContent='flex-end';
      b0.style.paddingRight='4px';
      board.appendChild(b0);
    }
    brancas.forEach(({el,sem})=>{
      const preta=sem+1;
      if(preta>fim||teclaBranca(preta))return;
      const b=document.createElement('button');
      b.className='key preta';
      b.type='button';
      b.dataset.sem=String(preta);
      b.textContent=bareName(((preta%12)+12)%12);
      b.setAttribute('aria-label',nameOf(preta));
      const esq=Math.round(el.getBoundingClientRect().left-base+larg*0.72);
      b.style.width=Math.round(larg*0.6)+'px';
      b.style.left=esq+'px';
      // and at the other end, the same: the name goes where the key still is
      if(esq+larg*0.6>board.clientWidth){b.style.justifyContent='flex-start';b.style.paddingLeft='4px';}
      board.appendChild(b);
    });
    tecladoMedeMapa();
  });
  teclaOitavasFeitas=oitavas;
  teclaDeitadoFeito=teclaDeitado();
  /* What is on the screen, named by its ends — the first key and the last,
     rather than by a count of octaves nobody asked for. */
  const now=document.getElementById('keys-oct-now');
  if(now){
    /* A caret, because a reading that can be pressed has to say so: framed like
       the arrows it was still being read as a label. */
    now.dataset.repouso=nameOf(teclaBase)+'–'+nameOf(fim)+' ⌄';
    now.onclick=()=>tecladoAbrePag('nota');
    tecladoMostraNotas();
  }
  const dn=document.getElementById('keys-oct-down'),up=document.getElementById('keys-oct-up');
  if(dn)dn.onclick=()=>tecladoOctMove(-12);
  if(up)up.onclick=()=>tecladoOctMove(12);
  /* One octave of wide keys or two of narrower ones — a switch rather than a
     page, because it is one question with two answers and you change it while
     looking at the keys. Upright there is only room for one, so it is not asked
     there. */
  const sp=document.getElementById('keys-span');
  if(sp){
    sp.style.display=teclaDeitado()?'':'none';
    sp.textContent=tr('range.octaves',{one:'{n} octave',other:'{n} octaves'},{n:oitavas});
    sp.setAttribute('aria-label',sp.textContent);
    sp.onclick=()=>{
      state.keyOctaves=(tecladoOitavas()===1)?2:1;
      tecladoSilencia();
      buildTeclado();
    };
  }
  // the voice, in a box under the keys, the way the tuner keeps its two
  row.innerHTML='';
  const box=document.createElement('button');
  box.className='panel-box';box.type='button';
  const t=document.createElement('span');t.textContent=soTexto(tr('sec.timbre','Timbre'));
  box.appendChild(t);
  box.setAttribute('aria-label',soTexto(tr('sec.timbre','Timbre'))+' — '+timbreLabel(state.timbre));
  box.onclick=()=>tecladoAbrePag('som');
  row.appendChild(box);
  page.innerHTML='';
  page.classList.remove('notas-doze');
  page.style.display=teclaPag?'':'none';
  if(teclaPag==='som'){
    earCaixasSeg(page,availableTimbres().map(t=>[t.k,timbreLabel(t.k)]),state.timbre,v=>{
      tecladoSilencia();
      setTimbre(v);
      tecladoFechaPag();      // a page is one question: answering it puts you back
    });
  } else if(teclaPag==='nota'){
    /* Which note the stretch begins on: all twelve. It was the seven naturals,
       because a keyboard beginning on a black key has that black key half over
       the note below it — which is not there. But that is what a real keyboard
       looks like where you crop it, and E flat to E flat is a thing to want, so
       the ends are cropped and the twelve are offered. */
    page.classList.add('notas-doze');
    const agora=((teclaBase%12)+12)%12;
    earCaixasSeg(page,NOTES.map(function(_,pc){return [pc,bareName(pc)];}),agora,pc=>{
      tecladoSilencia();
      const oct=octOf(teclaBase);
      teclaBase=tecladoClampa(semitone(NOTES[pc],oct),tecladoOitavas());
      tecladoFechaPag();
    });
  }
  spreadPanelsSoon();
}
/* Every key's rectangle, measured once, so that finding the key under a finger
   costs arithmetic and not a layout. Blacks first: they lie over the whites and
   a finger on one is on the black. */
function tecladoMedeMapa(){
  const board=document.getElementById('keys-board');
  teclaMapa=[];
  if(!board||!board.offsetParent)return;
  const pretas=[],brancas=[];
  board.querySelectorAll('.key').forEach(el=>{
    const r=el.getBoundingClientRect();
    if(!r.width||!r.height)return;
    (el.classList.contains('preta')?pretas:brancas).push(
      {el:el,l:r.left,r:r.right,t:r.top,b:r.bottom});
  });
  /* The seams between the whites are closed, so the board has no point on it
     that belongs to no key. The keys are drawn 2px apart — that gap is the
     line you see between them, and it is worth seeing — but a gap you can see
     is not a gap you should be able to land in. Measured, those 14 seams were
     28px of an 812px board: one tap in thirty landed on nothing and made no
     sound, and a finger already holding a note lost it by trembling across
     one. Each white now reaches its neighbour, meeting at the middle of the
     seam, and the outermost two reach the ends of the board.

     The blacks keep their exact rectangles and are still tested first, so they
     continue to win where they lie over a seam; closing the whites underneath
     them changes nothing there. */
  brancas.sort((a,b)=>a.l-b.l);
  for(let i=0;i<brancas.length-1;i++){
    const meio=(brancas[i].r+brancas[i+1].l)/2;
    brancas[i].r=meio; brancas[i+1].l=meio;
  }
  if(brancas.length){
    const rb=board.getBoundingClientRect();
    brancas[0].l=Math.min(brancas[0].l,rb.left);
    brancas[brancas.length-1].r=Math.max(brancas[brancas.length-1].r,rb.right);
  }
  teclaMapa=pretas.concat(brancas);
}
/* How wide the board is decides how many octaves it holds, and the width is not
   known until the screen has been laid out with the keyboard on it — the mode's
   own class arrives after the first build, and the phone can be turned at any
   time. So the count is measured again after every layout, and the board is
   rebuilt only when the answer changed. */
function tecladoAfere(){
  if(state.mode!=='keys'||emCasa||pastaAberta)return;
  const b=document.getElementById('keys-board');
  if(!b||!b.offsetParent)return;
  /* Turning the phone can leave the count of octaves the same — one either way,
     if he chose one sideways — and the screen is still a different screen: the
     switch belongs to the landscape and was staying behind, over a keyboard
     whose keys had moved under it. Whichever changed, the keyboard is built
     again; when neither did, the rectangles are measured where they now are. */
  if(tecladoOitavas()!==teclaOitavasFeitas||teclaDeitado()!==teclaDeitadoFeito)buildTeclado();
  else tecladoMedeMapa();      // same keys, somewhere else on the screen
}
/* Every event brings the whole hand, and the whole hand is what is answered.

   Reading only changedTouches was not enough: a chord would not sound on the
   phone, one finger at a time worked and two never did, and every explanation I
   had for it was a guess about which event iOS was withholding. So nothing is
   inferred from which event arrived. Each touchstart, touchmove and touchend
   carries e.touches — every finger currently on the glass — and the keyboard
   simply makes what is sounding match it: a finger with no note gets one, a
   note whose finger has gone is let go, and a finger that has slid onto another
   key changes note. Whichever events the platform decides to send, the next one
   puts it right.

   The listeners sit on the board as well as on the document, since a touch that
   starts on a key is the board's business either way, and the pointer path is
   kept for the mouse — the first touch switches it off so nothing is counted
   twice. */
(function(){
  const board=()=>document.getElementById('keys-board');
  /* Where a finger is, worked out from a table of rectangles rather than asked
     of the page. document.elementFromPoint has to have the layout up to date to
     answer, so it forces one — once per finger per move, which on a phone is
     nothing and on a slower tablet is the stutter that loses touches. The table
     is measured when the keys are drawn and again whenever the screen changes,
     which is the only time it can be wrong. Blacks first, because they lie over
     the whites. */
  const teclaEm=(x,y)=>{
    for(let i=0;i<teclaMapa.length;i++){
      const r=teclaMapa[i];
      if(x>=r.l&&x<r.r&&y>=r.t&&y<r.b)return r.el;
    }
    return null;
  };
  let houveToque=false;

  function reconcilia(e){
    const b=board();
    if(!b||!b.offsetParent)return;
    houveToque=true;
    const vistos={};
    for(const t of e.touches){
      const id='t'+t.identifier;
      vistos[id]=1;
      const k=teclaEm(t.clientX,t.clientY);
      const sem=k?+k.dataset.sem:null;
      if(teclasDedos[id]===undefined){
        if(k)tecladoPressiona(k,id);
      } else if(k&&sem!==teclasDedos[id]){
        /* A note changes only when the finger has found another key. It used
           to change whenever the semitone differed from the one being held,
           and "no key" counts as different — so a finger that found nothing
           let go of its note and put nothing in its place.

           There is plenty of nothing to find. The keys have a 2px gap between
           them and the map is built from each key's own rectangle, so at the
           height you actually play, 14 seams of 2px are no key at all: 28px of
           the 812px board, measured. A finger resting across a seam, or
           trembling over one, drops its note and gets it back when it moves
           off — Carl, 29-12-2026: "de vez em quando toca o som todo e de vez
           em quando toca e para. Tipo, truc, truc. Com 2 dedos funciona
           sempre." Three fingers are three chances of that per move, and they
           are not independent of how still a hand can be while holding three.

           A finger between two keys has not left the instrument, so it keeps
           what it is holding. That also covers sliding off the end of the
           board: the note holds until the finger lifts, and lifting always
           releases it, since the touch then leaves e.touches. */
        tecladoLarga(id);
        tecladoPressiona(k,id);
      }
    }
    Object.keys(teclasDedos).forEach(id=>{
      if(String(id).charAt(0)==='t'&&!vistos[id]&&!emLimbo[id])tecladoLarga(id);
    });
    tecladoMostraNotas();
  }
  function noTeclado(e){
    const b=board();
    if(!b||!b.offsetParent)return false;
    if(b.contains(e.target))return true;
    for(const t of e.touches)if(teclaEm(t.clientX,t.clientY))return true;
    for(const t of e.changedTouches)if(teclaEm(t.clientX,t.clientY))return true;
    return false;
  }
  /* The refusal comes first and the reading second — but only over the keys. A
     touch that lands between two keys is still a touch on the keyboard and its
     gesture has to be refused; a touch on the octave arrows or on the voice is
     a tap on a button, and refusing that one refuses the button with it. That
     is what took the whole top row out on Android: the row answered nothing,
     because the press had been cancelled before it could become a tap. */
  const noTabuleiro=e=>{
    const b=board();
    if(!b||!b.offsetParent)return false;
    const r=b.getBoundingClientRect();
    const lista=(e.touches&&e.touches.length)?e.touches:e.changedTouches;
    for(const t of lista)
      if(t.clientX>=r.left&&t.clientX<r.right&&t.clientY>=r.top&&t.clientY<r.bottom)return true;
    return false;
  };
  const inicio=e=>{
    if(!noTabuleiro(e))return;
    diag('touchstart  dedos='+e.touches.length+(e.cancelable?'':'  NAO RECUSAVEL'));
    if(e.cancelable)e.preventDefault();   // no scrolling, no zoom, no pinch
    reconcilia(e);
  };
  const move=e=>{
    if(!houveToque)return;
    if(!Object.keys(teclasDedos).length&&!noTabuleiro(e))return;
    if(e.cancelable)e.preventDefault();
    reconcilia(e);
  };
  const fim=e=>{
    if(!houveToque)return;
    diag('touchend  ficam='+e.touches.length);
    reconcilia(e);
  };
  /* A cancel is not a lift. When the system decides the hand was a gesture —
     and on an iPad three fingers are its own gesture, which is the difference
     between two fingers that always work and three that stutter — it takes the
     touches and sends touchcancel. The fingers are still on the glass. Letting
     the notes go there is what turns a held chord into "truc".

     So a cancelled finger keeps its note for a moment instead. Usually the
     browser resumes within a frame or two with a fresh touchstart carrying
     every finger still down, and the reconciliation above picks them up with
     nothing heard in between — the ids are new, so the old ones are held back
     from that pass by emLimbo rather than being swept up as fingers that left.
     If nothing resumes, they are let go, and the worst case is a note that
     runs 400ms long rather than one that stops dead.

     Releasing a stale id afterwards is safe even when the same key was taken
     again under a new id: tecladoLarga stops the sound only when no other
     finger is holding that semitone. */
  const GRACA=400;
  let emLimbo={},limboT=null;
  const cancelado=e=>{
    if(!houveToque)return;
    const presos=Object.keys(teclasDedos).filter(id=>String(id).charAt(0)==='t');
    diag('TOUCHCANCEL  o sistema levou '+((e&&e.changedTouches)?e.changedTouches.length:'?')+
         ', seguravam '+presos.length);
    if(!presos.length)return;
    presos.forEach(id=>{emLimbo[id]=1;});
    clearTimeout(limboT);
    limboT=setTimeout(()=>{
      const largadas=Object.keys(emLimbo).filter(id=>teclasDedos[id]!==undefined).length;
      if(largadas)diag('a graca expirou, largo '+largadas);
      Object.keys(emLimbo).forEach(id=>{
        if(teclasDedos[id]!==undefined)tecladoLarga(id);
      });
      emLimbo={};
      tecladoMostraNotas();
    },GRACA);
  };
  ['touchstart'].forEach(ev=>{
    document.addEventListener(ev,inicio,{passive:false});
  });
  document.addEventListener('touchmove',move,{passive:false});
  document.addEventListener('touchend',fim,{passive:true});
  document.addEventListener('touchcancel',cancelado,{passive:true});

  document.addEventListener('pointerdown',e=>{
    if(houveToque||e.pointerType==='touch')return;   // the touch path has it
    const b=board();
    if(!b||!b.contains(e.target))return;
    const k=e.target.closest&&e.target.closest('.key');
    if(!k)return;
    e.preventDefault();
    tecladoPressiona(k,e.pointerId);
    tecladoMostraNotas();
  },{passive:false});
  const larga=e=>{
    if(teclasDedos[e.pointerId]===undefined)return;
    tecladoLarga(e.pointerId);tecladoMostraNotas();
  };
  document.addEventListener('pointerup',larga);
  document.addEventListener('pointercancel',larga);
  window.addEventListener('blur',()=>{tecladoSilencia();tecladoMostraNotas();});

  /* What touch-action does not cover. Carl, 29-12-2026: "nao consigo utilizar
     varios dedos, parece que ele vai assumir funções de touch do telefone ou
     tablet."

     The reconciliation above is not the problem — driven with three synthetic
     fingers it plays C, E and G, and letting the middle one go leaves the other
     two sounding. The touches are being taken away before they arrive.

     Three ways that happens, none of them stopped by touch-action:none:

     - WebKit has its own pinch and rotate events, gesturestart/change/end, and
       touch-action does not suppress them. user-scalable=no has been ignored on
       iOS since iOS 10, so on an iPad a second finger on the keys is read as a
       zoom and the system keeps both. This is the one that matches "it takes
       over the phone's touch functions" most exactly.
     - Holding a note IS a long press. Android pops the context menu and iOS the
       callout, and either cancels every touch in flight — the chord you were
       holding stops mid-note.
     - Two quick taps on one key is a double-tap, and a double-tap is a zoom.

     All three are refused, and only over the board: the row above the keys is
     buttons, and refusing a gesture there is what took that row out on Android
     once before. gesturestart carries no touch list, only the midpoint between
     the fingers, so that is what is tested. */
  const sobreOTabuleiro=(x,y)=>{
    const b=board();
    if(!b||!b.offsetParent)return false;
    const r=b.getBoundingClientRect();
    return x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom;
  };
  ['gesturestart','gesturechange','gestureend'].forEach(ev=>{
    document.addEventListener(ev,e=>{
      /* While fingers are already on the keys the gesture is never wanted,
         wherever its midpoint fell: two fingers an octave apart have their
         midpoint between them, which can be off the board entirely. */
      if(Object.keys(teclasDedos).length||sobreOTabuleiro(e.clientX,e.clientY)){
        diag(ev+(e.cancelable?' recusado':'  NAO RECUSAVEL'));
        if(e.cancelable)e.preventDefault();
      }
    },{passive:false});
  });
  document.addEventListener('contextmenu',e=>{
    const b=board();
    if(b&&b.offsetParent&&b.contains(e.target))e.preventDefault();
  });
})();

/* ---------- undo ----------
   One step back, wherever you were. Not built control by control — every button
   would have to know how to undo itself, and the one that forgot would be the
   one you needed. Instead: a photograph of everything before a tap, and a look
   at it afterwards. If nothing moved, the photograph is thrown away, so opening
   a panel or pressing Start never costs you a step.

   What it holds is what the app is: the state, each mode's own bundle, the
   shared rotation, and the three drawers — so undoing a deleted exercise
   actually brings it back, and the drawer is written to disk again.

   What it does not hold is how you are reading today: the theme, the language,
   the note names. Those are the same things a saved exercise leaves alone, and
   for the same reason.

   Restoring stops the playing. Putting a different exercise under a scheduler
   that is mid-bar is not something to be clever about. */
const UNDO_MAX=30;
let undoPilha=[],undoPend=null,undoRelogio=0;
function undoFoto(){
  return {s:JSON.stringify(state),
          modos:JSON.stringify(metroPerMode),
          lista:JSON.stringify({l:listaComum,u:usoComum}),
          ex:JSON.stringify(exercises),
          pastas:JSON.stringify(exFolders),
          pats:JSON.stringify(patterns),
          caminho:exPath.slice()};
}
const undoIguais=(a,b)=>a.s===b.s&&a.modos===b.modos&&a.lista===b.lista&&
                        a.ex===b.ex&&a.pastas===b.pastas&&a.pats===b.pats;
function undoFecha(){
  if(!undoPend)return;
  const agora=undoFoto();
  if(!undoIguais(undoPend,agora)){
    undoPilha.push(undoPend);
    if(undoPilha.length>UNDO_MAX)undoPilha.shift();
  }
  undoPend=null;
  pintaUndo();
}
function undoMarca(){
  undoFecha();                       // the one before this settles first
  undoPend=undoFoto();
  clearTimeout(undoRelogio);
  undoRelogio=setTimeout(undoFecha,300);
}
function pintaUndo(){
  const b=document.getElementById('undo-btn');
  if(b)b.classList.toggle('empty',!undoPilha.length);
}
function desfazer(){
  undoFecha();
  const f=undoPilha.pop();
  if(!f){setStatus(tr('undo.none','Nothing to undo.'));setTimeout(()=>setStatus(''),1600);return;}
  if(state.playing){state.playing=false;setPlayUI(false);stopPlayback();}
  const novo=JSON.parse(f.s);
  Object.keys(state).forEach(k=>{if(!(k in novo))delete state[k];});
  Object.assign(state,novo);
  const modos=JSON.parse(f.modos);
  Object.keys(metroPerMode).forEach(k=>delete metroPerMode[k]);
  Object.assign(metroPerMode,modos);
  const L=JSON.parse(f.lista);listaComum=L.l||[];usoComum=!!L.u;
  exercises=JSON.parse(f.ex);exFolders=JSON.parse(f.pastas);patterns=JSON.parse(f.pats);
  exPath=(f.caminho||[]).slice();exMoving=null;
  writeExercises();writeFolders();writePatterns();
  rebuildEverything();buildExercises();buildPatternList();updateRotationPanel();
  pintaUndo();
  setStatus(tr('undo.done','Undone. {n} left.',{n:undoPilha.length}));
  setTimeout(()=>setStatus(''),1800);
}
/* Before the tap, not after: the handler runs between these two, and the
   comparison at the end decides whether the tap was worth a step. The undo
   button itself is left out, or undoing would file itself as a thing to undo. */
document.addEventListener('pointerdown',e=>{
  if(e.target&&e.target.closest&&e.target.closest('#undo-btn'))return;
  undoMarca();
},true);
document.addEventListener('keydown',e=>{
  const alvo=e.target,campo=alvo&&/^(input|textarea)$/i.test(alvo.tagName);
  if((e.metaKey||e.ctrlKey)&&(e.key==='z'||e.key==='Z')){
    if(campo&&alvo.type!=='range')return;    // let a text field undo its own typing
    e.preventDefault();desfazer();return;
  }
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(campo||alvo===document.body||(alvo&&alvo.getAttribute&&alvo.getAttribute('role')==='button')||
     (alvo&&/^(button|select|summary)$/i.test(alvo.tagName)))undoMarca();
},true);

/* ---------- the guide ----------
   Asked for one panel at a time, rather than the whole guide with one part of
   it somewhere down the page. The map below ties a panel to its entry.

   The marks are not on the screen until you ask for them: a ? beside every
   panel is a ? you look past for a year, and on a phone the summary line beside
   the name is already full — at 320px there are 17 pixels spare, and the
   metronome's line is over its width as it is. So the switch lives beside the
   word Mode, which is a label with no panel of its own, and costs nothing
   anywhere else while it is off. */
const HELP_FOR={
  'sec-exercises':'help-exercises',
  'sec-scales':'help-scales','sec-range':'help-range','sec-progress':'help-progress',
  'sec-freenotes':'help-free','sec-freerange':'help-range',
  'metro-section':'help-metro','metro-more':'help-metro-run',
  'sec-rhythm':'help-phrasing','sec-sound':'help-timbre',
};
/* And the folds inside the metronome, which are panels in everything but the
   name — the accompaniment, the pattern and the mixer between them hold as much
   as any panel above. The Tuner has no panel at all, so its mark rides the one
   head it does have. */
const HELP_INLINE={
  // the modes themselves, which no panel below could speak for
  '#mode-back':'help-modes',
  /* Metro holds the metronome open with no summary of its own, so without this
     the four plainest entries in the guide had no mark anywhere in the one mode
     that is nothing but the metronome. */
  '#tempo-block .section-label':'help-metro',
  '#poly-block .section-label':'help-poly',
  '#groove-block .section-label':'help-acc',
  /* The pattern's own bar is off the screen inside a page, so its mark rides
     the line that says what the pattern is doing. */
  '#pat-info':'help-pattern',
  '#mix-head .section-label':'help-acc',
  '#subdiv-head .section-label':'help-metro',
  /* The tuner's settings are boxes now, and a mark inside a grid of boxes would
     be a cell of its own. It rides the line under the reading instead — which is
     what the guide's entry is about. */
  '#tuner-hz':'help-tuner',
};
let helpMarks=false;
function toggleHelpMarks(){helpMarks=!helpMarks;paintHelpMarks();}
function helpMark(secao,nome){
  const b=document.createElement('button');
  b.className='q-btn q-mark';b.type='button';b.textContent='?';
  b.setAttribute('aria-label',tr('aria.helpFor','What {what} does',{what:nome}));
  /* A summary opens its panel when anything inside it is tapped, and this is
     inside one. */
  b.onclick=e=>{e.preventDefault();e.stopPropagation();openHelp(secao);};
  return b;
}
/* A closed <details> keeps its contents laid out, so offsetParent alone said
   yes to marks nobody can see or reach — inside the metronome while it is
   folded away. checkVisibility answers the question that was being asked; where
   it is missing, the old test stands and the extra marks are hidden anyway. */
function heVisivel(el){
  if(!el)return false;
  return el.checkVisibility?el.checkVisibility():!!el.offsetParent;
}
/* One mark per page, and no page marked twice. Three marks in the accompaniment
   that all opened the same six entries read as three broken buttons rather than
   as one answer — so a page that already has a mark on the screen does not get
   another, and the panel that owns it wins over the group inside it. */
function paintHelpMarks(){
  const sw=document.getElementById('help-toggle');
  if(sw)sw.classList.toggle('on',helpMarks);
  /* The way to the whole thing comes up with the marks and goes with them. */
  const man=document.getElementById('help-manual');
  if(man)man.hidden=!helpMarks;
  document.querySelectorAll('.q-mark').forEach(b=>b.remove());
  if(!helpMarks)return;
  const feitas=new Set();
  for(const painel in HELP_FOR){
    const d=document.getElementById(painel);
    if(!heVisivel(d))continue;
    const s=d.querySelector(':scope>summary');
    // Metro holds its metronome panel open with no summary at all; there the
    // mark for it rides on Tempo, the first thing inside it
    if(!heVisivel(s))continue;
    const sec=HELP_FOR[painel];
    if(feitas.has(sec))continue;
    const t=s.querySelector('span[data-t]')||s.firstElementChild;
    if(!t)continue;
    feitas.add(sec);
    t.insertAdjacentElement('afterend',helpMark(sec,t.textContent));
  }
  for(const sel in HELP_INLINE){
    const el=document.querySelector(sel);
    if(!heVisivel(el))continue;
    /* Inside a panel its summary is gone — the bar at the top says what this is
       — and the mark rode on that summary. So there the mark rides on the bar,
       and opens the page for the panel you are looking at rather than the one
       about the modes. */
    let sec=HELP_INLINE[sel];
    if(sel==='#mode-back'&&painelAberto&&HELP_FOR[painelAberto])sec=HELP_FOR[painelAberto];
    if(feitas.has(sec))continue;
    feitas.add(sec);
    const nome=sel.indexOf('#tuner')===0?tr('tuner','Tuner'):el.textContent;
    el.insertAdjacentElement('afterend',helpMark(sec,nome));
  }
}
/* One section, or all of them. Asked for a panel, the guide is that panel: the
   title of the whole thing goes, since the section's own heading is the title
   now, and the way back to everything sits at the foot of it. */
function helpOnlySection(id){
  const o=document.getElementById('help-overlay');
  if(!o)return;
  o.querySelectorAll('.help-sec').forEach(s=>{s.style.display=(!id||s.id===id)?'':'none';});
  const top=o.querySelector('.help-top');if(top)top.style.display=id?'none':'';
  const all=document.getElementById('help-all');if(all)all.style.display=id?'':'none';
}
function helpShowAll(){
  helpOnlySection(null);
  const o=document.getElementById('help-overlay');if(o)o.scrollTop=0;
}
function openHelp(anchor){
  const o=document.getElementById('help-overlay');
  if(!o)return;
  measureViewport();          // same reason as the settings sheet
  o.hidden=false;
  document.body.style.overflow='hidden';
  helpOnlySection(anchor||null);
  // jump, do not glide: the sheet has only just appeared and there is nothing
  // to follow with the eye
  o.scrollTop=0;
}
function closeHelp(){
  const o=document.getElementById('help-overlay');
  if(!o)return;
  o.hidden=true;
  document.body.style.overflow='';
}
function helpOpen(){const o=document.getElementById('help-overlay');return o&&!o.hidden;}
/* Opening a panel brings its own marks into view — the tempo and the
   accompaniment live inside one. toggle does not bubble, hence the capture. */
document.addEventListener('toggle',e=>{
  if(helpMarks&&e.target&&e.target.tagName==='DETAILS')paintHelpMarks();
  // and a panel folded away closes the deleting it was opened for
  if(e.target&&e.target.id==='sec-exercises'&&!e.target.open&&apagaEx){apagaEx=false;buildExercises();}
},true);
(function(){
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(settingsOpen()){e.preventDefault();closeSettings();return;}
    if(helpOpen()){e.preventDefault();closeHelp();}
  });
})();

/* pointer-events keeps a mouse or a finger off it, but not a keyboard, and not
   script. While it is pinned the panel simply refuses to close, however it is
   asked. */
(function(){
  const ms=document.getElementById('metro-section');
  if(ms)ms.addEventListener('toggle',()=>{if(ms.classList.contains('pinned')&&!ms.open)ms.open=true;});
})();

/* ---------- one panel open at a time ----------
   The complaint was never the number of settings; it was being able to have
   all of them open at once, which turns a mode into a wall. Opening one closes
   the one before it, so what is on the screen is the thing being worked on.

   The pinned metronome is not one of them: in Metro it IS the mode, it cannot
   be closed, and closing it to open Exercises would be closing the mode. The
   families inside Scales already do this among themselves, one level down. */
/* Some sections come in pairs — Scale's notes and Free's, Scale's range and
   Free's — and opening one already opens its twin, so that switching mode does
   not change the shape of the screen. Only one of a pair is ever on the screen.
   Closing the twin here started a war between the two rules: this one shut it,
   the mirror opened it again, and the two ran until the tab gave up. A pair
   counts as the one panel it looks like. */
const grupoDaSeccao=id=>{
  const s=SECTIONS.find(x=>x.id===id);
  return s?s.group:undefined;
};
document.addEventListener('toggle',e=>{
  const d=e.target;
  if(!d.open||!d.classList||!d.classList.contains('sec'))return;
  if(d.classList.contains('pinned'))return;
  const meu=grupoDaSeccao(d.id);
  document.querySelectorAll('details.sec[open]').forEach(o=>{
    if(o===d||o.classList.contains('pinned'))return;
    if(meu&&grupoDaSeccao(o.id)===meu)return;
    o.open=false;
  });
  spreadPanelsSoon();
},true);

// after the browser has laid the panel out, not before
/* The note readout is part of the frame, so when it appears it takes its height
   from the panels — and nothing was telling them. Same trap as the status line:
   the frame changed and no one re-measured.

   What matters is whether it is there, not what it says. Re-measuring on every
   change meant re-measuring on every note — several times a second, each one
   clearing and re-setting margins — and the panels were being laid out again
   under someone who was only trying to read the note. */
(function(){
  const watch=['current-note','current-freq'];
  let had=null;
  const check=()=>{
    const now=watch.some(id=>{
      const el=document.getElementById(id);
      return el&&el.textContent.trim()!=='';
    });
    if(now===had)return;
    had=now;
    spreadPanelsSoon();
  };
  const obs=new MutationObserver(check);
  watch.forEach(id=>{
    const el=document.getElementById(id);
    if(el)obs.observe(el,{childList:true,characterData:true,subtree:true});
  });
  check();
})();

function spreadPanelsSoon(){
  requestAnimationFrame(()=>requestAnimationFrame(spreadPanels));
  // a frame never comes while the page is hidden, and it can come back to a
  // layout worked out before the change; the timer covers both
  setTimeout(spreadPanels,120);
}

function initSections(){
  // earlier versions remembered these across launches — which sections were
  // open, and the pattern you were writing; clear what they left behind rather
  // than leave dead keys sitting in storage forever
  try{
    const stale=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(k&&(k.indexOf('scaletune-studio-sec-')===0||k==='scaletune-studio-pattern'))stale.push(k);
    }
    stale.forEach(k=>localStorage.removeItem(k));
  }catch(e){}
  SECTIONS.forEach(s=>{
    const d=document.getElementById(s.id);
    if(!d)return;
    d.open=false;
    d.addEventListener('toggle',()=>{
      // mirror onto the other sections in the same group
      spreadPanelsSoon();
      if(d.open)revealPanel(d);
      if(s.group)SECTIONS.forEach(o=>{
        if(o.group!==s.group||o.id===s.id)return;
        const e=document.getElementById(o.id);
        if(e&&e.open!==d.open)e.open=d.open;
      });
      refreshSectionSummaries();
    });
  });
  refreshSectionSummaries();
}

/* ---------- theme ---------- */
/* ---------- palettes ----------
   A theme is three colours: the ground it is all written on, the colour of what
   is chosen and sounding, and the colour of what stops or is wrong. Everything
   else — the three greys of the surfaces, the three of the ink, the lines, the
   fills behind a selection — is worked out from those three here rather than
   written out six times, so a new palette is three values and not a stylesheet.

   The ladders are the ones the app already had: the surfaces rise from the
   ground, the ink is held to 7:1 against the palest surface it sits on, and the
   selection wears the accent with ink chosen for the fill it lands on. */
function _rgb(h){h=String(h).replace('#','');
  if(h.length===3)h=h.split('').map(c=>c+c).join('');
  return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];}
function _hx(r,g,b){const f=n=>Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,'0');
  return '#'+f(r)+f(g)+f(b);}
function mistura(a,b,t){const A=_rgb(a),B=_rgb(b);
  return _hx(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t);}
function luz(c){const v=_rgb(c).map(x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4);});
  return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2];}
function contraste(a,b){const x=luz(a),y=luz(b);
  return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);}
/* Walk a colour toward white or black until it can be read on the ground it is
   going to sit on. Measured rather than chosen, because a palette's ground can
   be any lightness and a fixed grey clears on one and not on the next. */
/* Both ways, and whichever gets there. A colour already at white cannot be made
   whiter — the accent of a rotated palette can be exactly that, sitting on a
   pale card — so darkening it is the only move, and which move helps is a
   question with an answer rather than a guess. */
function _passos(cor,para,fundo,alvo){
  let c=cor;
  for(let i=0;i<30&&contraste(c,fundo)<alvo;i++)c=mistura(c,para,0.07);
  return c;
}
function ateContraste(cor,fundo,alvo){
  if(contraste(cor,fundo)>=alvo)return cor;
  const claro=_passos(cor,'#ffffff',fundo,alvo);
  const escuro=_passos(cor,'#000000',fundo,alvo);
  return contraste(claro,fundo)>=contraste(escuro,fundo)?claro:escuro;
}
/* The other way round: a fill that moves until the ink on it can be read. White
   on a mid green cannot be made whiter, so it is the green that gives. */
function fundoAteContraste(fundo,tinta,alvo){
  const para=luz(tinta)>0.5?'#000000':'#ffffff';
  let f=fundo;
  for(let i=0;i<30&&contraste(tinta,f)<alvo;i++)f=mistura(f,para,0.06);
  return f;
}
const PALETAS=[
  {k:'preto',   base:'dark', fundo:'#060606',acento:'#8d9c93',alerta:'#c98d86'},
  {k:'papel',   base:'light',fundo:'#d6cba8',acento:'#3f5147',alerta:'#9c4a3c'},
  {k:'ambar',   base:'dark', fundo:'#0a0a0a',acento:'#e2b53a',alerta:'#d2442f'},
  {k:'ceu',     base:'light',fundo:'#eef1f6',acento:'#1e50a2',alerta:'#e0a400'},
  {k:'noite',   base:'dark', fundo:'#0b1220',acento:'#4aa3c7',alerta:'#e0665a'},
  {k:'quadro',  base:'dark', fundo:'#16211b',acento:'#cfd8c6',alerta:'#d98b5f'},
  /* A deeper red than any of the others, and turned once it is the ground. */
  {k:'vinho',   base:'dark', fundo:'#1c1012',acento:'#d9a34a',alerta:'#a12a2a'},
  /* Darker grounds and stronger colours: the accents are saturated rather than
     muted, and every ground is near the bottom of the range — which is where a
     strong colour has the most room to be strong. */
  {k:'violeta', base:'dark', fundo:'#140c1c',acento:'#a06bff',alerta:'#ff4d6d'},
  {k:'esmeralda',base:'dark',fundo:'#08140f',acento:'#16c281',alerta:'#e0553f'},
  {k:'ferrugem',base:'dark', fundo:'#150d0a',acento:'#ff7a29',alerta:'#c81d3c'},
  {k:'gelo',    base:'dark', fundo:'#0a1016',acento:'#3fd0d8',alerta:'#ff5470'},
  /* Six triads out of Sanzo Wada's dictionary of colour combinations, 1933 —
     the values as they circulate in the digitised edition, which is not the
     book. They are the only palettes here not built around a near-black ground:
     the ground is one of his own colours, so the generator has to work for its
     surfaces, and what comes out still looks like him. */
  {k:'wada-ouro',     base:'dark', fundo:'#4d6659',acento:'#c19a3b',alerta:'#9c3f36'},
  {k:'wada-hortensia',base:'light',fundo:'#6c7fa8',acento:'#d7a49a',alerta:'#8d8f89'},
  {k:'wada-terracota',base:'dark', fundo:'#3f7a6a',acento:'#b4573b',alerta:'#d9bb8a'},
  {k:'wada-pavao',    base:'dark', fundo:'#1d6a7a',acento:'#d6452c',alerta:'#c9902f'},
  {k:'wada-ameixa',   base:'dark', fundo:'#4a2b46',acento:'#7a7a3c',alerta:'#d98f9a'},
  {k:'wada-cosmos',   base:'dark', fundo:'#20406b',acento:'#e8b0a6',alerta:'#e0c15a'},
];
function paletaDe(k){return PALETAS.find(p=>p.k===k)||PALETAS[0];}
/* The same three colours can be three themes: which of them is the ground,
   which is the selection and which is the alarm. Six palettes and three turns
   of each is eighteen without a longer list to read — and a red ground, which
   no palette here would otherwise have. */
let ROTACOES={};
try{ROTACOES=JSON.parse(localStorage.getItem('scaletune-studio-rot')||'{}')||{};}catch(e){ROTACOES={};}
/* All six arrangements of three colours, not the three turns of a wheel: turning
   keeps the third one where it was relative to the other two, and half the
   themes a palette can make were unreachable. */
const ARRANJOS=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
function rotacaoDe(k){return ((ROTACOES[k]|0)%ARRANJOS.length+ARRANJOS.length)%ARRANJOS.length;}
function coresDe(p){
  const c=[p.fundo,p.acento,p.alerta],a=ARRANJOS[rotacaoDe(p.k)];
  return [c[a[0]],c[a[1]],c[a[2]]];
}
function rodaPaleta(k,d){
  ROTACOES[k]=(rotacaoDe(k)+d+ARRANJOS.length)%ARRANJOS.length;
  try{localStorage.setItem('scaletune-studio-rot',JSON.stringify(ROTACOES));}catch(e){}
  if(currentTheme()===k)applyTheme(k); else buildThemeRow();
}
/* The whole set of tokens, from the three. */
function tokensDaPaleta(p){
  const cores=coresDe(p);
  const branco='#ffffff',preto='#000000';
  const bg=cores[0];
  /* A surface sits a measured step off the ground rather than a fixed
     percentage of it: on black, a step toward white is a dark grey; on a
     mid-green ground the same percentage would be a wash, and on paper it would
     be nothing at all. The step is a contrast ratio, so it reads as a step
     whatever the ground is — and near-white grounds take theirs downward,
     there being nowhere else to go. */
  const degrau=(base,para,alvo)=>{
    let c=base;
    for(let i=0;i<40&&contraste(c,base)<alvo;i++)c=mistura(c,para,0.04);
    return c;
  };
  /* The ink is whichever of black and white can be read on the ground, and the
     surfaces move AWAY from it: a page in the middle of the range gets cards
     that are darker than it when the ink is white, and lighter when it is
     black. Only where there is nowhere left to go — a ground already at black
     or at white — do they step toward the ink instead, which is the case both
     of the app's first two themes were built on. */
  const tinta=contraste(branco,bg)>=contraste(preto,bg)?branco:preto;
  const escuro=tinta===branco;
  const oposto=escuro?preto:branco;
  /* Both ways are tried: a step up and a step down, each pushed as far as the
     ink needs. A ground already at black cannot step down at all, so that
     candidate is thrown away — it would be no step — and of what is left the
     one the ink reads best on wins. */
  const cand=[];
  [oposto,tinta].forEach(para=>{
    const c=fundoAteContraste(degrau(bg,para,1.45),tinta,8.5);
    if(contraste(c,bg)>=1.25)cand.push(c);
  });
  const bg2=cand.length
    ?cand.reduce((a,b)=>contraste(tinta,a)>=contraste(tinta,b)?a:b)
    :degrau(bg,tinta,1.45);
  const bg3=mistura(bg,bg2,0.55);
  const texto =ateContraste(tinta,bg2,10);
  const texto2=ateContraste(mistura(texto,bg2,0.22),bg2,8);
  const texto3=ateContraste(mistura(texto,bg2,0.34),bg2,7);
  const linha =mistura(bg2,tinta,0.20);
  const linha2=mistura(bg2,tinta,0.30);
  const linha3=mistura(bg2,tinta,0.40);
  const acento=cores[1],alerta=cores[2];
  /* A fill takes the ink that can be read on it, and then moves until it can. */
  const enche=(cor,forca)=>{
    const f0=mistura(bg,cor,forca);
    const ink=contraste(branco,f0)>=contraste(preto,f0)?branco:preto;
    return {bg:fundoAteContraste(f0,ink,5.5),fg:ink};
  };
  const modo=enche(acento,escuro?0.5:0.7);
  const stop=enche(alerta,escuro?0.55:0.75);
  const sel =enche(tinta,escuro?0.26:0.62);
  return {
    '--bg':bg,'--bg2':bg2,'--bg3':bg3,
    '--border':linha,'--border2':linha2,'--border3':linha3,
    '--text':texto,'--text2':texto2,'--text3':texto3,
    '--blue':sel.fg,'--blue-bg':sel.bg,
    '--mode':ateContraste(acento,bg2,4.5),'--mode-bg':modo.bg,'--mode-fg':modo.fg,
    '--green':ateContraste(acento,bg2,4.5),'--green-bg':modo.bg,
    '--green-hi':ateContraste(acento,bg2,7),
    '--brand':ateContraste(acento,bg,4.5),
    '--stop':ateContraste(alerta,bg2,4.5),'--stop-bg':stop.bg,'--stop-fg':stop.fg,
    '--red':ateContraste(alerta,bg2,4.5),'--red-bg':mistura(bg,alerta,escuro?0.3:0.6),
    '--yellow':ateContraste(acento,bg2,4.5),'--yellow-bg':mistura(bg,acento,escuro?0.3:0.6),
    '--wipe':ateContraste(alerta,bg2,5),'--wipe-bd':mistura(bg2,alerta,0.5),
    '--fader':texto,'--qink':texto,'--qbd':linha3,
    '--hit1':texto3,'--hit2':ateContraste(acento,bg2,4.5),'--hit3':ateContraste(alerta,bg2,4.5),
    /* The tuner's two answers are the palette's own two, taken up in brightness
       until they carry across a room. */
    '--afina-mal':ateContraste(mistura(alerta,escuro?branco:preto,0.25),bg2,5),
    '--afina-bem':ateContraste(mistura(acento,escuro?branco:preto,0.25),bg2,5),
    '--premido':escuro?'1.22':'0.92',
    '--toque':escuro?'rgba(255,255,255,.5)':'rgba(20,14,4,.3)',
  };
}
function currentTheme(){return document.documentElement.getAttribute('data-tema')||'preto';}
function currentBrilho(){return document.documentElement.getAttribute('data-brilho')||'brilho';}
function applyTheme(k){
  const p=paletaDe(k);
  const raiz=document.documentElement;
  raiz.setAttribute('data-tema',p.k);
  /* The base decides what the browser paints behind the page; which of the three
     colours is the ground decides whether this is a dark theme or a light one. */
  const t0=tokensDaPaleta(p);
  raiz.setAttribute('data-theme',contraste('#ffffff',t0['--bg2'])>=contraste('#000000',t0['--bg2'])?'dark':'light');
  Object.keys(t0).forEach(n=>raiz.style.setProperty(n,t0[n]));
  buildThemeRow();
}
function setTheme(k){
  applyTheme(k);
  try{localStorage.setItem('scaletune-studio-theme',k);}catch(e){}
}
function applyBrilho(b){
  document.documentElement.setAttribute('data-brilho',b);
  buildThemeRow();
}
function setBrilho(b){
  applyBrilho(b);
  try{localStorage.setItem('scaletune-studio-brilho',b);}catch(e){}
}

/* ---------- settings ---------- */
function noteHint(){
  return {
    letters:tr('notes.hint.letters','C D E F G A B — as written in English-language music.'),
    solfege:tr('notes.hint.solfege','Dó Ré Mi Fá Sol Lá Si — the note keeps its name in every key.'),
    german: tr('notes.hint.german','C D E F G A H — sharps take -is and flats -es: Fis, Des, Es. The seventh is H, and the note under it is B.'),
  }[state.noteNames]||'';
}
function buildSettings(){
  const lr=document.getElementById('lang-row');
  if(lr){
    lr.innerHTML='';
    LANGS.forEach(l=>{
      const b=document.createElement('button');
      b.className='pick-btn'+(LANG===l.code?' active':'');
      b.dataset.lang=l.code;b.textContent=l.label;
      b.onclick=()=>{
        [...lr.children].forEach(c=>c.classList.toggle('active',c===b));
        setLang(l.code);
      };
      lr.appendChild(b);
    });
  }
  const nr=document.getElementById('notenames-row');
  if(nr){
    nr.innerHTML='';
    Object.keys(NOTE_STYLES).forEach(k=>{
      const b=document.createElement('button');
      b.className='pick-btn'+(state.noteNames===k?' active':'');
      b.dataset.style=k;b.textContent=noteStyleLabel(k);
      b.onclick=()=>{setNoteNames(k);paintNoteHint();};
      nr.appendChild(b);
    });
  }
  buildThemeRow();
  paintNoteHint();
  buildSetBoxes();
}
/* A theme is chosen by looking at it, not by reading its name: three circles in
   a row, the colours the palette is made of. */
function buildThemeRow(){
  const row=document.getElementById('theme-row');
  if(!row)return;
  row.innerHTML='';
  const agora=currentTheme();
  PALETAS.forEach(p=>{
    const b=document.createElement('button');
    b.className='pick-btn tema-btn'+(agora===p.k?' active':'');
    b.type='button';b.dataset.theme=p.k;
    b.setAttribute('aria-label',p.k);
    const seta=(d,glifo,rotulo)=>{
      const x=document.createElement('span');
      x.className='tema-seta';x.textContent=glifo;
      x.setAttribute('role','button');x.setAttribute('aria-label',rotulo);
      x.onpointerdown=e=>{e.stopPropagation();e.preventDefault();rodaPaleta(p.k,d);};
      return x;
    };
    b.appendChild(seta(-1,'\u2039',tr('set.turnBack','Turn the colours back')));
    coresDe(p).forEach(c=>{
      const o=document.createElement('span');
      o.className='tema-cor';o.style.background=c;
      b.appendChild(o);
    });
    b.appendChild(seta(1,'\u203A',tr('set.turn','Turn the colours')));
    b.onclick=()=>setTheme(p.k);
    row.appendChild(b);
  });
  const linha=document.getElementById('brilho-row');
  if(linha){
    linha.innerHTML='';
    [['brilho',tr('set.gloss','Gloss')],['mate',tr('set.matte','Matte')]].forEach(([k,label])=>{
      const b=document.createElement('button');
      b.className='pick-btn'+(currentBrilho()===k?' active':'');
      b.type='button';b.textContent=label;
      b.onclick=()=>setBrilho(k);
      linha.appendChild(b);
    });
  }
}
function paintNoteHint(){
  const h=document.getElementById('notenames-hint');
  if(h)h.textContent=noteHint();
}
/* Which of the three is open, or the three themselves. */
let setPag=null;
const SET_PAGS=[
  {k:'lang', nome:()=>tr('set.language','Language'),
   diz:()=>{const l=LANGS.find(x=>x.code===LANG);return l?l.label:LANG;}},
  {k:'notes',nome:()=>tr('set.notenames','Note names'),
   diz:()=>noteStyleLabel(state.noteNames)},
  /* A palette has no name — it is three colours — so the box says its own name
     and nothing else. */
  {k:'theme',nome:()=>tr('set.theme','Theme'),diz:()=>''},
];
function buildSetBoxes(){
  const row=document.getElementById('set-boxes');
  if(!row)return;
  row.innerHTML='';
  SET_PAGS.forEach(d=>{
    const b=document.createElement('button');
    b.className='panel-box';b.type='button';
    const nome=soTexto(d.nome());
    const t=document.createElement('span');t.textContent=nome;
    b.appendChild(t);
    let diz='';try{diz=soTexto(d.diz());}catch(e){}
    if(diz){const u=document.createElement('span');u.className='sub';u.textContent=diz;b.appendChild(u);}
    b.setAttribute('aria-label',diz?nome+' — '+diz:nome);
    b.onclick=()=>abreSetPag(d.k);
    row.appendChild(b);
  });
}
function abreSetPag(k){setPag=k;pintaSettings();
  const o=document.getElementById('settings-overlay');if(o)o.scrollTop=0;}
/* The one button in the corner is both ways out: back to the three, and then
   out of the settings altogether. */
function settingsVolta(){
  if(setPag){setPag=null;pintaSettings();return;}
  closeSettings();
}
function pintaSettings(){
  const o=document.getElementById('settings-overlay');
  if(!o)return;
  o.classList.toggle('numa-pagina',!!setPag);
  SET_PAGS.forEach(d=>{
    const el=document.getElementById('set-'+d.k);
    if(el)el.style.display=(setPag===d.k)?'':'none';
  });
  const t=document.getElementById('set-title');
  const d=SET_PAGS.find(x=>x.k===setPag);
  if(t)t.textContent=d?soTexto(d.nome()):tr('set.title','Settings');
  const x=document.getElementById('set-close');
  if(x)x.textContent=setPag?'\u2039':'\u2715';
  buildSetBoxes();
}
function openSettings(){
  const o=document.getElementById('settings-overlay');
  if(!o)return;
  setPag=null;
  buildSettings();
  pintaSettings();
  /* The sheet is as tall as the window can be seen to be, and the bar of the
     browser may have come or gone since anything last measured it. */
  measureViewport();
  o.hidden=false;o.scrollTop=0;
  document.body.style.overflow='hidden';
}
function closeSettings(){
  const o=document.getElementById('settings-overlay');
  if(!o)return;
  o.hidden=true;
  if(!helpOpen())document.body.style.overflow='';
}
function settingsOpen(){const o=document.getElementById('settings-overlay');return o&&!o.hidden;}

/* ---------- language, applied ----------
   The English in the markup is the source, so it is kept as written the first
   time the page is read and put back whenever English is chosen again. A key
   missing from a pack falls back to it rather than to a blank or to the key —
   a half-finished translation should read as half English, not as a broken app. */
const ORIGINAL=new Map();
function snapshotMarkup(){
  document.querySelectorAll('[data-t]').forEach(el=>ORIGINAL.set(el,el.innerHTML));
  document.querySelectorAll('[data-ta]').forEach(el=>
    ORIGINAL.set(el.dataset.ta+'@'+(el.id||''),el.getAttribute('aria-label')||''));
}
function applyMarkup(){
  document.querySelectorAll('[data-t]').forEach(el=>{
    const v=PACK&&PACK[el.dataset.t];
    el.innerHTML=(v!=null)?v:(ORIGINAL.get(el)!=null?ORIGINAL.get(el):el.innerHTML);
  });
  document.querySelectorAll('[data-ta]').forEach(el=>{
    const k=el.dataset.ta,v=PACK&&PACK[k];
    const fall=ORIGINAL.get(k+'@'+(el.id||''));
    el.setAttribute('aria-label',(v!=null)?v:(fall!=null?fall:el.getAttribute('aria-label')||''));
  });
}
/* Every control whose words come from JS is built again. The rows are cheap and
   there are no half-measures: a language that changes some labels and not
   others is worse than one that takes a moment. */
function rebuildEverything(){
  buildTimbreRow();buildPitchLists();buildBlueRow();
  buildDroneGrid();buildFreeGrid();
  buildBeats();buildPolyBeats();updateSupersededControls();
  buildGrooveRow();buildKitRow();buildDensityRow();buildHatRow();buildMixer();
  buildPatternEditor();buildMetroOnRow();buildSubdivRow();buildClickModeRow();
  buildAlignRow();buildSpeedControls();buildGapRow();buildRootMoveRow();buildRepeatRow();
  buildExercises();resetLabel();
  renderPitchPickers();updateInfo();
  /* The numbers you can read as well as the rows you can press. This rebuilt
     every control that is drawn from scratch and none of the ones that are
     written into a field — the tempo, the bar, the two volumes — so an exercise
     opened into the mode you were already in played at 145 while the box said
     60, and the next nudge of the slider took it back to what the box said.
     redrawMetro is the one place that puts every metronome control back to what
     the state says; a mode change was calling it and a loaded exercise was not. */
  redrawMetro();
  refreshSectionSummaries();updateRotationPanel();updateDroneReadout();
  setMode(state.mode);
}
let langLoading=null;
function setLang(code){
  if(!LANGS.some(l=>l.code===code)||LANG===code)return Promise.resolve();
  try{localStorage.setItem('scaletune-studio-lang',code);}catch(e){}
  return loadPack(code).then(()=>{
    LANG=code;
    document.documentElement.setAttribute('lang',code);
    // a language proposes how notes are named; it never overrules a choice
    if(!notesChosen){
      const def=(LANGS.find(l=>l.code===code)||{}).notes;
      if(def&&NOTE_STYLES[def])state.noteNames=def;
    }
    applyMarkup();rebuildEverything();buildSettings();
  });
}
/* A pack read once is kept, so going back to a language is instant — and the
   promise is remembered separately from the words, because a promise that has
   already resolved does not run its work again: sharing one was how going
   en → pt → en → pt left the second pt in English. */
const PACKS={};
function loadPack(code){
  if(code==='en'){PACK=null;return Promise.resolve();}
  if(PACKS[code]){PACK=PACKS[code];return Promise.resolve();}
  if(langLoading&&langLoading.code===code)return langLoading.p;
  /* The service worker holds it after the first fetch, which is what makes a
     language work offline, and drops it when a new build changes the cache
     name. The build stamp on the URL is for the layer underneath: the browser's
     own HTTP cache, which no service worker sits in front of on a first visit,
     and which will otherwise hand back yesterday's pack for as long as it likes
     — a whole language silently one build behind. A new build, a new URL. */
  const p=fetch('lang/'+code+'.json?v='+APP_VERSION)
    .then(r=>r.ok?r.json():null)
    .then(j=>{
      if(j){PACKS[code]=j;PACK=j;}
      else{PACK=null;setStatus(tr('lang.failed','That language could not be loaded.'));}
    })
    .catch(()=>{PACK=null;setStatus(tr('lang.failed','That language could not be loaded.'));});
  langLoading={code,p};
  return p;
}

/* ---------- init ---------- */
/* The English in the markup is kept before anything can overwrite it, so
   choosing English again restores exactly what was written rather than a
   round trip through a pack. */
snapshotMarkup();
/* A note-name choice is the reader's; a language only proposes one. Chosen once,
   it stays whatever the language becomes — a Portuguese teacher who reads
   letters keeps letters. */
let notesChosen=false;
try{
  const n=localStorage.getItem('scaletune-studio-notes');
  if(n&&NOTE_STYLES[n]){state.noteNames=n;notesChosen=true;}
}catch(e){}
try{
  const l=localStorage.getItem('scaletune-studio-lang');
  if(l&&LANGS.some(x=>x.code===l)&&l!=='en'){
    // the pack arrives after the first paint; the app is readable in English until it does
    LANG='en';
    setTimeout(()=>{const want=l;LANG='en';setLang(want);},0);
  }
  if(!notesChosen){
    const def=(LANGS.find(x=>x.code===(l||'en'))||{}).notes;
    if(def&&NOTE_STYLES[def])state.noteNames=def;
  }
}catch(e){}
applyTheme(currentTheme());
initSections();
initFamilies();
buildTimbreRow();
buildPitchLists();
buildBlueRow();
buildDroneGrid();
buildFreeGrid();
buildBeats();
buildPolyBeats();
updateSupersededControls();
buildGrooveRow();
buildKitRow();
buildDensityRow();
buildHatRow();
buildMixer();
buildPatternEditor();
buildMetroOnRow();
buildSubdivRow();
buildClickModeRow();
buildAlignRow();
buildSpeedControls();
buildRootMoveRow();
buildRepeatRow();
readExercises();
buildExercises();
readPatterns();
buildPatternList();
(function(){
  const f=document.getElementById('ex-name');
  // Enter saves, the way Enter does in a name field. The space bar already
  // types rather than starting the app: swallowsSpace() covers text inputs.
  if(f)f.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();saveExercise();}
  });
  const g=document.getElementById('pat-name');
  if(g)g.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();savePatternAs();}
  });
})();
tuckWordmark();
renderPitchPickers();
/* Everything above builds the controls; this puts the app into the mode it says
   it is in. Without it the opening mode kept whatever the markup happened to
   say, which is how Drone opened with no metronome — the panel is marked hidden
   in the markup, from when Drone had no metronome, and only a mode change ever
   corrected it. */
/* The template every mode starts from, taken before anything has been chosen:
   60 to the quarter, four to the bar, no count-in and no tempo change. */
METRO_FRESH=metroSnapshot();
METRO_FRESH_G={};
SO_DO_METRO.forEach(k=>METRO_FRESH_G[k]=state[k]);
METRO_FRESH_G.mix=clonar(state.mix);
METRO_FRESH_G.custom=clonar(state.custom);
TUNER_FRESH={};
SO_DO_TUNER.forEach(k=>TUNER_FRESH[k]=state[k]);
// and the same template for an exercise, which is what one that is shared is
// measured against — see EX_FRESH
fixaExFresh();
setMode(state.mode);
/* Every dropdown in the app becomes a wheel. They are all in the markup from
   the start, so one pass here catches them all; what fills them with options
   happens later and does not care. */
/* Changing the name is changing the target, so the question that was asked
   about the old one no longer stands. */
['ex-name','pat-name'].forEach(id=>{
  const f=document.getElementById(id);
  if(f)f.addEventListener('input',desarmaGuardar);
});
pintaUndo();          // nothing to undo yet, and the button says so
montaRoladores();
resetLabel();
/* How full each fader is, in per cent, for the track to paint itself with.
   Delegated rather than wired one by one: the mixer builds its own and the
   metronome moves between panels, so anything that asks for one gets it. */
function pintaFader(el){
  if(!el||el.type!=='range')return;
  const lo=parseFloat(el.min)||0,hi=parseFloat(el.max);
  const alto=isFinite(hi)?hi:100;
  const v=parseFloat(el.value);
  const p=alto>lo?Math.max(0,Math.min(100,(v-lo)/(alto-lo)*100)):0;
  el.style.setProperty('--f',p.toFixed(2));
}
function pintaFaders(){document.querySelectorAll('input[type=range]').forEach(pintaFader);}
/* A fader moved by anything but a hand is two writes and not one: the value,
   which moves the cap, and the fill behind it, which is drawn by the app and
   knows nothing until it is told. Tap tempo and the typed number did only the
   first, so the cap went and the line stayed where it was. Anything that sets
   a fader goes through here, and then it cannot be forgotten. */
function poeFader(el,v){
  if(!el)return;
  el.value=v;
  pintaFader(el);
}
document.addEventListener('input',e=>{if(e.target&&e.target.type==='range')pintaFader(e.target);},true);
// A wheel over a range input silently changes its value — that once moved
// the BPM from 80 to 123 during testing. Block it; drag or arrow keys only.
document.querySelectorAll('input[type=range]').forEach(el=>{
  el.addEventListener('wheel',e=>e.preventDefault(),{passive:false});
});
// Same trap on a number field, but only while it holds focus: scrolling the
// page just after typing a bar length would quietly count it up. Drop focus and
// let the page scroll — the field keeps what was typed.
document.querySelectorAll('input[type=number]').forEach(el=>{
  el.addEventListener('wheel',()=>{ if(document.activeElement===el)el.blur(); },{passive:true});
  /* Typing into a field that already holds a number should replace it, not add
     digits to the end: nobody wants to clear 120 before typing 90. */
  /* Selecting inside the focus handler is enough on a desktop; on iOS the touch
     that gave focus can clear it again, so it is asked for once more after the
     event has finished. */
  const takeAll=()=>{
    try{el.select();}catch(e){}
    setTimeout(()=>{try{if(document.activeElement===el)el.select();}catch(e){}},0);
  };
  el.addEventListener('focus',takeAll);
  el.addEventListener('click',takeAll);
});

/* Selecting the whole field on focus, so a tempo is typed over rather than
   backspaced away first. */
(function(){
  const b=document.getElementById('bpm-display');
  if(b)b.addEventListener('focus',()=>setTimeout(()=>{try{b.select();}catch(e){}},0));
})();

/* Typed tempo. The value is applied as it is typed but only clamped on blur or
   Enter — clamping mid-keystroke would rewrite "1" into "30" before the second
   digit of "120" could be typed. */
(function(){
  const el=document.getElementById('bpm-display');
  el.addEventListener('input',()=>{
    const v=parseInt(el.value,10);
    if(!isNaN(v)&&v>=BPM_MIN&&v<=BPM_MAX){
      state.bpm=v;tapTimes=[];
      state.practice.rampFrom=state.bpm;   // typed by hand, same as the slider
      buildSpeedControls();refreshSectionSummaries();
    }
  });
  const settle=()=>{
    let v=parseInt(el.value,10);
    if(isNaN(v))v=state.bpm;
    setBpm(v);
    poeFader(document.getElementById('bpm-slider'),state.bpm);
  };
  el.addEventListener('blur',settle);
  el.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();settle();el.blur();}
  });
})();

/* The two typed numbers in Tempo Change. Like the tempo field itself, each is
   clamped when it settles rather than as it is typed, so a half-typed number is
   not rewritten under the player's fingers. */
(function(){
  const bind=(id,lo,hi,commit,read)=>{
    const el=document.getElementById(id);
    if(!el)return;
    el.addEventListener('input',()=>{
      const v=parseInt(el.value,10);
      if(!isNaN(v)&&v>=lo&&v<=hi)commit(v);
    });
    const settle=()=>{
      const v=parseInt(el.value,10);
      if(isNaN(v)){el.value=read();return;}
      commit(Math.max(lo,Math.min(hi,v)));
      el.value=read();
    };
    el.addEventListener('blur',settle);
    el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();settle();el.blur();}});
  };
  bind('speed-amount',1,TEMPO_STEP_MAX,setTempoStep,()=>state.practice.tempoStep);
  bind('ramp-to',BPM_MIN,BPM_MAX,setRampTo,()=>state.practice.rampTo);
})();

/* Bar length: a picker rather than a typed number, so it is one tap on a phone. */
const SIG_MAX=30;
(function(){
  const sel=document.getElementById('sig-4');
  for(let i=1;i<=SIG_MAX;i++)sel.appendChild(new Option(i,i));
  sel.addEventListener('change',()=>setSig(parseInt(sel.value,10)));
  renderSigFields();
})();

/* The two polyrhythm counts, picked rather than typed: one tap beats three. */
(function(){
  [['poly-a','a'],['poly-b','b']].forEach(([id,which])=>{
    const sel=document.getElementById(id);
    for(let i=POLY_MIN;i<=POLY_MAX;i++)sel.appendChild(new Option(i,i));
    sel.value=String(state.poly[which]);
    sel.addEventListener('change',()=>setPolyCount(which,parseInt(sel.value,10)));
  });
})();

/* Space starts and stops, for desktop use. It has to stand down where Space
   already means something: inside a field being typed into, and on a button or
   a section header, where the browser treats it as a press.

   Sliders are not one of those places. Nothing is typed into them, but they
   keep focus after a drag, so blocking every input meant Space stopped working
   until you clicked elsewhere. */
const TYPING_TYPES=['text','number','search','tel','email','password','url'];
function swallowsSpace(t){
  if(!t)return false;
  if(t.isContentEditable)return true;
  const tag=t.tagName;
  if(tag==='TEXTAREA'||tag==='SELECT'||tag==='BUTTON'||tag==='SUMMARY')return true;
  if(tag==='INPUT')return TYPING_TYPES.indexOf((t.type||'text').toLowerCase())>=0;
  return false;
}
/* A button keeps focus after a pointer click, and Space on a focused button
   presses it again — so after tapping the tempo, Space added another tap
   instead of starting. Drop focus after pointer clicks only: a click driven
   from the keyboard reports detail 0, and those keep focus where it was. */
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('button');
  if(b&&e.detail>0)b.blur();
},true);

document.addEventListener('keydown',e=>{
  if(e.code!=='Space'&&e.key!==' ')return;
  if(helpOpen())return;
  if(swallowsSpace(e.target))return;
  if(e.repeat)return;
  e.preventDefault();
  togglePlay();
});

// Only registers on a secure origin; over plain http on a LAN address the
// browser refuses and the app simply runs without the offline cache.
// Skipped on localhost so a development reload always shows the current code —
// a stale cached build silently wasted a lot of debugging time.
if('serviceWorker' in navigator){
  const dev=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  window.addEventListener('load',()=>{
    if(dev){
      navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister())).catch(()=>{});
      if(window.caches)caches.keys().then(ks=>ks.forEach(k=>caches.delete(k))).catch(()=>{});
      return;
    }
    // Reload once when a new worker takes over. Without this the page that is
    // already on screen keeps showing whatever the previous worker served, so
    // an update appears to do nothing however many times the app is reopened.
    let reloading=false;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      if(reloading)return;
      reloading=true;
      location.reload();
    });
    // updateViaCache:'none' keeps the worker script itself out of the HTTP
    // cache, so an update check always sees what the host actually has
    navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{
      reg.update().catch(()=>{});                 // check on every launch
      setInterval(()=>reg.update().catch(()=>{}),60*60*1000);
    }).catch(()=>{});
  });
}

// A visible build stamp, so it is possible to tell at a glance which version a
// device is actually running instead of guessing.
document.getElementById('build-stamp').textContent='build '+APP_VERSION;
// The app opens on the six, whatever mode the state happens to hold
pintaCasa();
fitWordmark();
spreadPanelsSoon();
// the name is set in a face that may not have arrived yet, and a fallback font
// is a different width; measure again once the real one is in
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitWordmark).catch(()=>{});
/* An exercise that arrived as a link. Last, because importing one opens it and
   everything it opens has to be built by then; and read out of the address
   straight away, so that a reload is not a second copy of the same thing. */
(function(){
  const h=location.hash||'';
  if(h.indexOf('#x=')!==0)return;
  const codigo=h.slice(3);
  try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
  if(codigo)setTimeout(()=>importaEx(codigo),0);
})();
