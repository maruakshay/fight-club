// Story text and order. A line is [speaker, text, shot]. Shots: wide, face, low, side.
export const STORY = {
  open: [
    ['', 'Your brother Teo fought in this basement for a year. Nine weeks ago he stopped answering his phone.', 'wide'],
    ['', 'You found his hand wraps in an empty flat. Nobody here will say his name.', 'side'],
    ['', 'House rule: a man who loses must answer one question. So you wrap your hands.', 'wide'],
  ],
  chapters: [
    { id: 'danny', title: 'The new kid', ease: .74,
      before: [['Danny', 'You are new too? Good. They told me I get an easy one tonight.', 'face'], ['You', 'I am looking for Teo.', 'wide'], ['Danny', 'We are not supposed to talk about him. Can we just start?', 'face']],
      after: [['Danny', 'All right. All right. I took his spot. They gave me his locker.', 'low'], ['Danny', 'There was a dock pass in it. Ask Viktor. He runs the night shift.', 'low']],
      lost: 'Danny helps you up. He looks sorry about it.' },
    { id: 'viktor', title: 'Night shift', ease: .84,
      before: [['Viktor', 'Danny talks too much.', 'face'], ['You', 'You got my brother work at the docks.', 'side'], ['Viktor', 'I got him one night of work. This eye is what it cost me. Put your hands up.', 'face']],
      after: [['Viktor', 'He carried crates for the house. He opened one. That was his mistake.', 'low'], ['You', 'What was in it?', 'low'], ['Viktor', 'Ask the man who counts them. Kenji. He never forgets a number.', 'low']],
      lost: 'Viktor steps over you and asks for a towel.' },
    { id: 'kenji', title: 'The bookkeeper', ease: .92,
      before: [['Kenji', 'You drop your right hand after you jab. Your brother did the same.', 'face'], ['You', 'Then you watched him closely.', 'wide'], ['Kenji', 'I watch everyone. It is why I am still here.', 'face']],
      after: [['Kenji', 'Forty crates came in. Thirty-nine in my book. Teo wrote the true number on the wall.', 'low'], ['Kenji', 'After that, Ragnar walked him out. I heard one set of steps come back.', 'low']],
      lost: 'Kenji writes something small in his book.' },
    { id: 'ragnar', title: 'One set of steps', ease: 1.0,
      before: [['Ragnar', 'You have his face. That is bad luck for you.', 'face'], ['You', 'You walked him out.', 'side'], ['Ragnar', 'I walk a lot of people out. Stand still and I will show you the way.', 'face']],
      after: [['Ragnar', 'He was alive. I put him on a train and told him to stay gone.', 'low'], ['You', 'Why would you help him?', 'low'], ['Ragnar', 'Because Marcus was told to do it another way. Marcus does what he is told.', 'low']],
      lost: 'Ragnar taps your cheek twice, then walks away.' },
    { id: 'marcus', title: 'What he is told', ease: 1.06,
      before: [['Marcus', 'Go home. I say that one time.', 'face'], ['You', 'You were supposed to kill him.', 'wide'], ['Marcus', 'And I was late that night. Think about why, while you are on the floor.', 'face']],
      after: [['Marcus', 'I taught Teo to punch. I was not going to be the one.', 'low'], ['Marcus', 'The old man knows I was late. He has known for weeks. He is behind you.', 'low']],
      lost: 'Marcus carries you to the bench himself.' },
    { id: 'sol', title: 'The landlord', ease: 1.14,
      before: [['Sol', 'I built this room in 1981. I have never once fought in it for free.', 'face'], ['You', 'What do you want?', 'side'], ['Sol', 'Your brother has my crate number in his head. You win, I forget him. You lose, you tell me which train.', 'face']],
      after: [['Sol', 'Hm. It has been a long time since I saw this ceiling.', 'low'], ['Sol', 'The keys are in my coat. The room goes to whoever is standing. That is also a house rule.', 'low']],
      lost: 'Sol fixes his cuffs. "Which train?" You say nothing.' },
  ],
  choice: { ask: 'The keys are in your hand. The room waits.', options: ['Lock the door', 'Keep the room'] },
  endings: [
    [['', 'You turn the key from the outside. Nobody follows you up the stairs.', 'wide'], ['', 'At the station there is one missed call, from a number you do not know. You call it back.', 'wide'], ['Teo', '"Took you long enough."', 'wide']],
    [['', 'You put the keys in your pocket. Somebody rings the bell.', 'wide'], ['', 'A new man comes down the stairs. He says he is looking for someone.', 'side'], ['You', 'House rule. Win, and you can ask me.', 'wide']],
  ],
};
const KEY = 'fc-story', BLANK = { chapter: 0, ending: null };
export const save = {
  get() { try { return { ...BLANK, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...BLANK }; } },
  set(v) { localStorage.setItem(KEY, JSON.stringify({ ...this.get(), ...v })); }, clear() { localStorage.removeItem(KEY); },
};
