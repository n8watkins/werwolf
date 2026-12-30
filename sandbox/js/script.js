/* The words of the story, each under the name it has in the script: the voice in his head (head-), the wolf aloud (aloud-), the three he follows (ingram-, wilkin-, alwin-) and what frightened people pray (street-prays-).
 * Only words are here. When one of them is said is in marks.js, lead.js, scent.js, tempt.js, wary.js and crowd.js, and those ask for it by its name, so a line can be written anew here without touching a rule.
 * A name is <group>-<number>. `head-hurt-1b` is a second one for the same moment. {son} is his boy's name, from names.js, {led} whoever he followed last night: put() fills both.
 * line(id) gives one line, words(group) all of a group in their order. No test may ask for the words themselves. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const LINES = {
    // ---- The voice in his head: you, then we, and in the end I ----------------------
    'head-scent-1': 'You held this smell in your hand today. Follow it.', 'head-scent-1b': 'We held this smell in our hand today. It goes this way.', 'head-scent-1c': 'I know this one already. This way.',
    'head-scent-2': 'Ink, and cold sweat. He is afraid already.',
    'head-scent-3': 'Horse, and wet cloth. Somebody gentle. That will help you.',
    'head-scent-4': 'Salt. And under the salt, something you know.',
    'head-alone-1': 'One heart, and no other in the whole street.', 'head-alone-2': 'Nobody walks with this one. Nobody would know.', 'head-alone-3': 'That one looked back. I like it when they look.',
    'head-door-1': 'There is a heart behind that door. Listen.', 'head-door-1b': 'Somebody breathes behind that door. The wood is thin.', 'head-door-1c': 'We hear a heart in there. Doors open.', 'head-door-1d': 'A heart behind the door. We need not knock.', 'head-door-2': 'I hear you in there. That is only wood.', 'head-door-2b': 'I hear a heart behind that door. I can wait.',
    'head-hungry-1': 'You gave the boy your bread. Who feeds you?', 'head-hungry-2': 'You have been hungry all your life. Not tonight.', 'head-hungry-3': 'They ate while we counted. Now we eat.', 'head-hungry-4': 'I am hungry. You may look away.',
    'head-starving-1': 'You are starving. Every heart out here is food.', 'head-starving-2': 'Eat. You have nobody left to be good for.', 'head-starving-3': 'You are wasting away for strangers. Eat.', 'head-starving-3b': 'That is your own flesh you are burning.',
    'head-starving-4': 'We cannot carry him home if we cannot stand.', 'head-starving-4b': 'We are starving. The next one, whoever it is.', 'head-starving-5': 'We grow weak, and they sleep soundly.', 'head-starving-5b': 'We are feeding on ourselves. One heart ends that.',
    'head-starving-6': 'Whoever is nearest. I do not need a name.', 'head-starving-6b': 'I am starving. I hear them all.', 'head-starving-7': 'I gnaw on you until you bring me something.', 'head-starving-7b': 'I do not pity them. I do not pity you.',
    'head-hurt-1': 'Somebody near is bleeding. You smell it too.', 'head-hurt-1b': 'Blood, close by. It will not get far.', 'head-hurt-2': 'Somebody is bleeding. We could end it for them.', 'head-hurt-2b': 'We smell blood. We know what it is for.', 'head-hurt-3': 'I smell blood. I am already on my way.', 'head-hurt-3b': 'Blood. I did not have to look for it.',
    'head-hold-1': 'Feel how fast it goes. You did that.', 'head-hold-2': 'Ask, then. They will say anything now.', 'head-hold-3': 'Please, it says. Nobody ever said please to us.', 'head-hold-4': 'Let it talk. I am not listening.',
    'head-kill-1': 'Dead either way. Now only you go hungry.', 'head-kill-2': 'We killed that one for nothing, then.', 'head-kill-3': 'You leave them for the crows. I would not.',
    'head-kill-4': 'You are hungry and you walk away. For whom?', 'head-kill-4b': 'You had it. You will want it back.', 'head-kill-4c': 'We are still hungry. That is your doing.', 'head-kill-4d': 'We had it. You let it go.', 'head-kill-4e': 'I will remember where that one lives.', 'head-kill-4f': 'I can wait. You cannot.',
    'head-meal-1': 'You feel better. You may say so.', 'head-meal-1b': 'There. You are warm again.', 'head-meal-2': 'You are full. When were you last full?', 'head-meal-3': 'We are full. Somebody else paid, for once.', 'head-meal-4': 'We are strong enough to find him now.', 'head-meal-4b': 'That was one of them. We owe them nothing.', 'head-meal-5': 'That was nobody. I would have known.',
    'head-mercy-1': 'Kind. Will they be kind, when they have torches?', 'head-mercy-2': 'You let that one go. Who let {son} go?', 'head-mercy-3': 'We let that one go. The others will come.', 'head-mercy-4': 'Let that one run. I know the smell now.',
    'head-village-1': 'They saw the carriage go. They shut their doors.', 'head-village-2': 'Osbert sleeps in there. And one for the counting.', 'head-village-3': 'I smell bread here. I used to like it.',
    'head-home-1': 'You told her to bar the door. Against whom?', 'head-home-2': 'We do not go in there. Not hungry.', 'head-home-3': 'That house. Somebody used to count in it.',
    'head-dawn-1': 'Soon you have hands again. Wash them.', 'head-dawn-2': 'The night is nearly gone. What did we bring home?', 'head-dawn-3': 'Go and be Tom, then. I will be here.',
    /* A man of the watch near the one he follows, and when he is gone by (tempt.js). */
    'head-iron-1': 'Iron. Close. Wait.', 'head-iron-1b': 'Iron near us. Let it pass.', 'head-iron-1c': 'Iron. I will wait.', 'head-iron-3': 'You smell iron and lamp oil. Not yet.', 'head-iron-3b': 'Boots, and iron. We stay in the dark.',
    'head-iron-2': 'It has gone by. You can go now.', 'head-iron-2b': 'The iron is gone. Now we go.', 'head-iron-2c': 'No iron now. I go on.',
    'head-son-1':'He whistled something. You will not need it.', 'head-son-2': 'Brown eyes, or grey. We should have looked longer.', 'head-son-3': 'Somebody laughed at our table once. We forget who.', 'head-son-4': 'How old was he? Small. He was small.', 'head-son-5': 'There was a name. I ate it.', 'head-son-6': 'I am full. What was the boy called?', 'head-son-7': 'I came here for somebody. It does not matter.',
    /* What he learns on the way by smell alone: three places on each trail, and each for the three ages. */
    'head-find-ingram-1': 'He stood here. Ink on the wall, where he held on.', 'head-find-ingram-1b': 'He stood here, and held on to the wall. We smell the ink.', 'head-find-ingram-1c': 'Ink on the wall. This one could hardly stand.',
    'head-find-ingram-2': 'Somebody waited here with him. Candle wax, and clean gloves.', 'head-find-ingram-2b': 'There were two of them here. We smell wax, and clean gloves.', 'head-find-ingram-2c': 'Two stood here. One of them has no smell of his own.',
    'head-find-ingram-3': 'Small feet stood here in a line. He counted them.', 'head-find-ingram-3b': 'Small feet, in a line. We know what he counted.', 'head-find-ingram-3c': 'Small ones stood here. I do not count them.',
    'head-find-wilkin-1': 'She stood here a long time. He gave her his own bread.', 'head-find-wilkin-1b': 'The horse stood here. He fed her out of his hand. We never had so much.', 'head-find-wilkin-1c': 'Horse, and bread. He is good to the horse.',
    'head-find-wilkin-2': 'Somebody got up beside him here. Boots with nails in them.', 'head-find-wilkin-2b': 'A second one got up here. Boots, and iron. We go softly.', 'head-find-wilkin-2c': 'Another one got up here. Iron, and beer.',
    'head-find-wilkin-3': 'Straw, and milk. Somebody small was sick here.', 'head-find-wilkin-3b': 'Straw, and milk. Somebody small. We go on.', 'head-find-wilkin-3c': 'Straw. Something small lay in it. It is old.',
    'head-find-alwin-1': 'He put his sack down here. He washed his hands in the trough.', 'head-find-alwin-1b': 'He washed his hands here. We smell salt, and why he washed.', 'head-find-alwin-1c': 'He washed here. It did not help.',
    'head-find-alwin-2': 'Somebody took a sack from him here. Lye, and cold stone.', 'head-find-alwin-2b': 'Somebody met him here. We smell lye, and cold stone.', 'head-find-alwin-2c': 'One waited here for his sack. Cold hands.',
    'head-find-alwin-3': 'Wood shavings. You know that knife. He carried them out with the ash.', 'head-find-alwin-3b': 'Wood shavings. We knew somebody who cut wood.', 'head-find-alwin-3c': 'Wood shavings. It means nothing.',

    // ---- The wolf aloud: -1 forced through his teeth, -2 with his own voice ---------
    'aloud-ask-1': 'The boy. Where?', 'aloud-ask-2': 'Where did you take my son?', 'aloud-who-1': 'Who sent you?', 'aloud-who-2': 'Who gave you the letter?', 'aloud-more-1': 'More. Say more.', 'aloud-more-2': 'That is not all of it.', 'aloud-write-1': 'Three. Write three.', 'aloud-write-2': 'Write it down. Write three.',
    'aloud-quiet-1': 'Make no noise.', 'aloud-quiet-2': 'Be quiet and you go home.', 'aloud-back-1': 'Stay back. Stay.', 'aloud-back-2': 'Go home. You have children.', 'aloud-go-1': 'Go. While I can.', 'aloud-go-2': 'Go home. Bar the door.',
    /* To somebody he does not hold, out of the dark. */
    'aloud-dark-1': 'You. Who... came by?', 'aloud-dark-2': 'Do not turn round. Who came by here?',

    // ---- Ingram ---------------------------------------------------------------------
    'ingram-day-1': 'Ingram, the clerk. He wrote it down, at the tanners’ yards.', 'ingram-day-2': 'I carried them out. There were three. He wrote five.', 'ingram-day-3': 'After dark he takes the book to somebody. From the guildhall, every night.', 'ingram-day-4': 'He asked my name three times. He never once looked up.',
    'ingram-where-1': 'Hawise washes for the guildhall, by the river. Ask her what he lost.',
    'ingram-scent-1': 'A glove came down with the washing from the guildhall. Only the one.', 'ingram-scent-2': 'It’s only ink. He’d scrubbed at it until the seam went.', 'ingram-scent-3': 'Keep it dry. It’ll still smell of him tonight.', 'ingram-thing': 'Ingram’s glove', 'thing-1': 'It still smells of him.',
    'ingram-way-1': 'Three. And two.', 'ingram-way-1b': 'It’s only a number.', 'ingram-way-2': 'Nobody asked me. Nobody will ask.', 'ingram-seen-1': 'If it’s about the book, come in the morning.', 'ingram-seen-2': 'Stay in the light. Stay in the light.', 'ingram-jaws-1': 'Not the hand. Please. I write with that hand.',
    'ingram-talk-1': 'Three. There were three of them, and I wrote five.', 'ingram-talk-2': 'The letter had plain wax on it. I did what it said.', 'ingram-talk-3': 'I don’t get names. I get how many.', 'ingram-talk-4': 'Wilkin brings them. The carter. At the west gate, an hour after the bell.',
    'ingram-beg-1': 'I can write you out of it. Nobody would look.', 'ingram-beg-2': 'I only write things down!', 'ingram-go-1': 'Three. I’ll write three. I’ll write it tonight.',
    'ingram-home-1': '{led} came home last night. He won’t say what he saw.', 'ingram-home-2': 'He’s scratched out the five. It says three now.', 'ingram-home-3': 'Two men stand behind his stool today. They read along.',

    // ---- Wilkin ---------------------------------------------------------------------
    'wilkin-day-1': 'Wilkin. He drives the closed carriage. He ties cloth round the wheels.', 'wilkin-day-2': 'He asks if the horse is well. He never says where she’s been.', 'wilkin-day-3': 'After the bell he’s at the west gate. Then he takes a way no honest cart takes.',
    'wilkin-where-1': 'He was at a smith’s with a wheel. Ask the smiths. He left something there.',
    'wilkin-scent-1': 'He left this on my anvil. It goes round the wheels.', 'wilkin-scent-2': 'So as not to wake anybody, he said. He’s a kind man.', 'wilkin-scent-3': 'I’ve washed my hands twice since. You have it.', 'wilkin-thing': 'Cloth from Wilkin’s wheels',
    'wilkin-way-1': 'If we’re late they’ll take you from me.', 'wilkin-way-1b': 'Easy. We’re not late yet.', 'wilkin-way-2': 'Don’t pull. There’s nobody behind us.', 'wilkin-seen-1': 'What is it, girl? What have you got?', 'wilkin-seen-2': 'Not the horse. Not the horse.', 'wilkin-jaws-1': 'Somebody hold her head. She’ll hurt herself.',
    'wilkin-talk-1': 'Same wax on the next manor. And the one past that.', 'wilkin-talk-2': 'I’m never late. They’d take the horse from me.', 'wilkin-talk-3': 'One of them whistled. He never got to the end of it.', 'wilkin-talk-4': 'Alwin has the key. The cold kitchen, behind the steward’s. He goes out after the bell.',
    'wilkin-beg-1': 'I put straw in for them. I always put straw in.', 'wilkin-beg-2': 'My horse is waiting. Please.', 'wilkin-go-1': 'Where is she? She’ll be standing there. She’ll wait.',
    'wilkin-home-1': '{led} slept in the stall with the horse. He’s roped it shut.', 'wilkin-home-2': 'There’s another man on the carriage now. He uses the whip.',

    // ---- Alwin ----------------------------------------------------------------------
    'alwin-day-1': 'Alwin, from the back kitchen at the steward’s. He buys salt, and nothing to salt.', 'alwin-day-2': 'There’s never a fire in there. My dog won’t go past the door.', 'alwin-day-3': 'He’s out every night after the bell. And he always goes back.',
    'alwin-where-1': 'He was at the salt seller’s yesterday, in the market. He left his cloth there.',
    'alwin-scent-1': 'He wipes his hands on this before he pays me. Every time.', 'alwin-scent-2': 'They’re clean when he comes. He wipes them all the same.', 'alwin-scent-3': 'He forgot it yesterday. I don’t want it by the salt.', 'alwin-thing': 'Alwin’s cloth',
    'alwin-way-1': 'Salt. Cloth. String.', 'alwin-way-1b': 'It’s only work.', 'alwin-way-2': 'Then I sweep, and then I sleep.', 'alwin-seen-1': 'It’s only salt. You can have the salt.', 'alwin-seen-2': 'Oh.', 'alwin-jaws-1': 'Is it me, then? Is it my turn?',
    'alwin-talk-1': 'I salt what I’m told to salt. I don’t ask.', 'alwin-talk-2': 'They said, make a place ready. A small one.', 'alwin-talk-3': 'The farmer’s boy never came down to me. Be glad.', 'alwin-talk-4': 'It’s for the child next door to Agnes, in the village. Tomorrow, after the bell.',
    'alwin-beg-1': 'I sweep it out every night. It’s clean. It’s clean.', 'alwin-beg-2': 'Let me sleep first. Only let me sleep.', 'alwin-go-1': 'You’re sending me back there?',
    'alwin-home-1': 'There was smoke from the back kitchen this morning. I’ve never seen that.', 'alwin-home-2': 'They had it out by noon. {led} stood in the yard and watched.',

    // ---- Frightened people pray, a line at a time -----------------------------------
    'street-prays-1': 'Our Father. Our Father. I can’t remember it.', 'street-prays-2': 'Keep them asleep in there. Only keep them asleep.', 'street-prays-3': 'I’ll pay it back. God, I’ll pay it all back.', 'street-prays-4': 'Not in the dark. Let it get light first.', 'street-prays-5': 'I am not ready.',
    'street-prays-6': 'Our Father, who art in heaven...', 'street-prays-7': 'Give us this day... give us this day...', 'street-prays-8': 'Forgive us. Forgive us. Forgive us.', 'street-prays-9': 'Deliver us from evil. Deliver us. Please.',
    /* Somebody has seen something in the street, stands still, and would rather not know. */
    'street-shies-1': 'There’s somebody there.', 'street-shies-2': 'It’s late. I’m going home.', 'street-shies-3': 'I saw nothing. I saw nothing.', 'street-shies-4': 'Not that way. Not tonight.',
    /* What somebody answers whom he speaks to out of the dark, by what he is like: he freezes, he says the one thing he knows, or he runs. */
    'street-answers-1': 'I can’t move. I can’t move.', 'street-answers-2': 'Who’s... no. No, don’t come out.', 'street-answers-3': 'He went that way. Please. That way.', 'street-answers-4': 'One man, by himself. He never looked round.', 'street-answers-5': 'Nobody came by. Nobody. I swear it.', 'street-answers-6': 'That’s no man. That’s no man talking!', 'street-answers-7': 'There’s watch by the next lamp. Two of them. Let me go.',
  };
  const son = () => (WW.names && WW.names.STORY ? WW.names.STORY.wat.first : '');
  const put = (l, f) => l.replace(/\{(\w+)\}/g, (m, k) => (k === 'son' ? son() : f && f[k]) || m), key = (g, id) => id.startsWith(g + '-') && /^\d+[a-z]?$/.test(id.slice(g.length + 1));
  /* Every one of these is there when the page loads, or it says which is not. */
  const line = (id, f) => { if (!LINES[id]) throw new Error('no line ' + id); return put(LINES[id], f); }, words = (g, f) => Object.keys(LINES).filter((id) => key(g, id)).map((id) => put(LINES[id], f));
  /* A line too long for one card is shown, and said, a sentence at a time (talks.js, voice.js). */
  const pieces = (l) => (l.length > 72 ? l.match(/[^.?!]+[.?!]+/g).map((q) => q.trim()) : [l]);
  WW.script = { LINES, line, words, put, pieces };
})(typeof window !== 'undefined' ? window : globalThis);
