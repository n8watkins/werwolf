/* The living town: people with something to do, fear and how it runs from mouth to mouth, carts in the streets, dogs and rats.
 * What a body should show is in o.job (who), o.act (what the hands and legs do now), o.carry (what is held), o.talk (1 speaking, 2 listening) and o.gaze
 * (which way the head is turned from the body). Who he is comes from names.js: o.id, o.name, o.home (a door) and o.kin. s.talk is what somebody says to the player. Things let fall are in s.litter, stones in the air in s.stones, dogs and rats in s.strays,
 * and s.town keeps which streets are wary and which shutters are closed. */
(function (root) {
  const WW = root.WW; if (!WW.names && typeof require === 'function') { require('./names.js'); require('./script.js'); require('./talks.js'); }
  const C = WW.CONFIG, geo = WW.geo, { clamp, wrap, lerp } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, sign, sqrt, floor, PI } = Math, K = C.people, { emit, noise, say, sight, pace } = WW.sim;
  const T = {
    ring: 2500, fresh: 900,                 // people live this near to the player, and appear no closer than this unless out of a door
    alone: [800, 1800],                     // when a wolf's night begins: nobody stands nearer than the first, nor nearer than the second where he could see them down the street
    dense: { day: 4.2, night: 0.36 },       // walkers for 1000 units of an ordinary street
    watch: 0.29,                            // of the walkers at night those under this, and over 0.2, are watchmen
    full: { day: 130, night: 26 },         // with fewer than this about, the streets are filled up a little
    peer: { near: 110, dim: 0.8, long: [1.8, 0.9], rest: 6, lit: 1.2, fast: 0.6, sure: 170, most: 5 }, // half seen in the dark: not nearer than this, no plainer than this (WW.wary.plain), for so many seconds they are not sure. While he follows somebody also in the light (lit) and when he runs (fast), and whoever has seen him from no nearer than `sure`, and for no longer than `most`, goes home and says nothing (low on the ground, and upright), and so long after it begins anew
    meet: { press: 0.35, pace: 110, stay: 1.6, ease: 0.5 }, // the man walks into somebody who cannot give way: after so long (s) they step aside, that fast, and stay there so long; and so far a step he is moved himself when he only stands there
    see: { day: 780, night: 500 },          // how far the wolf is made out
    wary: { day: 45, night: 60 },           // seconds a street stays empty after it saw the wolf
    dogs: { day: 11, night: 9 }, rats: { day: 5, night: 14 },
    cart: { cart: 74, carriage: 100 }, bolt: 255, bend: 165, wide: 200, hitch: 54, bed: 50, axle: 58, nose: 38, tail: 168,
    stone: { v: 560, hurt: 3 }, ram: 330,   // a wolf this fast knocks people over
    sore: 7, block: 20, weep: 40, // a horse that was struck bolts for so long; so long a driver waits behind a dead one before he turns back; so long after her death nobody dares to come back to her
    inn: 640, // a night watchman comes no nearer to the tavern: nobody in there hears him
    past: 520, // so near the door of last night's dead has to be for somebody to point at it
    talk: { hear: 430, call: 650, sill: 320, drunk: 25, self: 13, seller: 7, rest: 24, watch: 18 }, // how far words carry, a watchman's call, and a voice through a shutter; then seconds: between any two words out of a drunk, between two lines of one person and of a seller, before the same people talk again, between two calls of the hour
    hurt: { crawl: 22, haul: 42, safe: 560, voice: 15, come: 480, leave: 330, busy: 200, look: 520, next: 8, gone: 30 }, // crawling and being dragged off; further than `safe` from the wolf he lies still; so many cries; a friend comes out with the wolf this far off, lets go when it is this near, and this near when it is busy; and how far off he may be; seconds until the next one dares to come, four times that for the third; out of your sight this long he has been fetched
    cut: { door: 10, falls: [15, 7], slow: [0.95, 0.6] }, // clawed, and still running: seconds until he looks for a door at all, until his strength is gone and he lies there (and up to so many more), and how fast he is at first and at the end, of his own speed
    seen: { fewer: 0.4, alone: 0.05, pair: 0.5, join: 400, home: 9, pace: 1.2 }, // a street that saw an attack, until dawn: how many are still out there; how gladly one alone and two together turn into it; how near another one has to be to go on with him, and else how soon he looks for a door; how much quicker they go
    his: { near: 2600, away: 900, gone: 20, lies: 1200, side: 1.75, arm: 110, comes: 640, with: 9, off: 560, step: 130, stones: 200, long: 120, sum: [9, 17], whistle: [16, 34], word: [26, 60], turn: 45 }, // Agnes and Kester: they are there with him this near to his home; so far off he has been away; seconds until they are back after the wolf, and no body may lie this near; how far round from her nose Agnes still sees him, and how near he must be; from where Kester comes to him, how many seconds he stays, how far from home he ever goes to meet him or along with him, and how near he knows his step through a wall; nobody throws a stone with one of the two this near to him; so many seconds away count as having been gone; seconds between two sums, two whistles, two words to each other, and before she greets him again
    round: { near: 2600, hush: 350, back: 60, open: 1.6, gap: 0.3, cut: 1.8, rest: 8, low: 45, hiss: 13, slow: 120, room: 1300, hang: 5 }, // the steward goes from door to door with him this near to the village; this near to him nobody says a word aloud; seconds until he is back when something drove him off, from the knock to the door, between two of them speaking, for a notch, before the next door, between two things one of them says low and between any two of them, and until he gives up a door he cannot get to; with him this near to Fish Street the steward sits in his room after the round, and so many seconds his man hangs up sticks there
    sign: { bell: 300, breath: 2.4, after: 70, near: 2600, hear: 330, gap: [1.1, 2.8], by: [30, 55], back: 60, dog: 430, off: 620, cart: 430, under: 14, woof: 24 }, // seconds into the day when the curfew bell rings, how long nobody moves then, how long they still speak of it; she sets out her bowls with him this near, and says what she says when he can hear it, with so many seconds between; what passers-by say to her; when she comes out again; a closed carriage this near sends a dog under a cart no further off than `cart`, and this far off or after `under` seconds it comes out
    wash: { near: 2300, off: 2700, scrub: [16, 30], wring: 7, hang: 9, gap: [14, 30], talks: 4, wolf: 900, reach: 46 }, // Hawise: she is there with him this near, and gone when he is that far off; how long she is at each thing, seconds between two things she says to herself, how many talks a day, how near the wolf has to be before she stops and looks at him, and from how near he can take the clothes
    lain: { sheet: 14, torn: 7, off: 34, sent: 18, walk: 44, half: 43, high: 24, church: 1700, again: 20, gone: 60, eaten: 0.2 }, // a body that was found: seconds until somebody brings a sheet, sooner over one that was eaten from (more than `eaten` of him); until two men come for him under it; until one of his people has been sent for; how fast they go, how far each is from his middle and how high he hangs; how near the church has to be, or they take him to a door further along the street; seconds until they try again; found, and out of your sight this long, he has been fetched
  };
  const TRADES = ['wife', 'merchant', 'smith', 'fishwife', 'baker', 'carter', 'wife', 'merchant', 'fishwife', 'carter'], KINDS = { porter: ['porter'], barrow: ['porter', 'carter'], docker: ['porter', 'smith'], monk: ['monk'], preacher: ['monk'], beggar: ['beggar'], drunk: ['drunk'], seller: ['baker', 'fishwife', 'merchant', 'wife'], door: ['wife', 'smith', 'baker'], watch: ['carter'], guest: ['carter', 'smith', 'porter', 'carter', 'merchant', 'wife'], keeper: ['baker'] };
  // ==== What they say =============================================================
  /* $ is the place, as the map names it, and & the name of whoever is dead or missing. No line is longer than one can read in passing, and nobody is funny. */
  const FEAR = ['Run! Don’t look, run!', 'Get inside! Get in!', 'Oh God. Oh God, no.', 'Help! Somebody, help!', 'The wolf! It’s the wolf!', 'Leave that! Just run!', 'Let me in! Open the door!', 'This way! Quick!', 'Move! Move, will you!', 'Wait! Wait for me!', 'Don’t just stand there!', 'Somebody get the watch!'],
    SEEN = ['That’s no dog! That’s no dog!', 'It’s looking at me!', 'Look at the size of it!', 'There! It’s right there!', 'It’s coming! It’s coming this way!', 'Behind you! Behind you!', 'It’s seen us!'], HEARD = ['What is it? What’s happening?', 'Who’s screaming?', 'Is it the wolf? Is it?', 'I’m not waiting to find out!', 'They’re all running! Come on!', 'Not again. Not in our street!', 'Where is it? Which way?'],
    BODY = ['There’s somebody lying there!', 'Oh no. No, no, no.', 'They’re dead! Somebody’s dead!', 'Over here! Somebody come here!', 'Hello? Can you hear me? Oh God.', 'Don’t come closer. Get somebody.'], pray = (...l) => l.map((n) => WW.script.line('street-prays-' + n)), PLEAD = ['Please. Please, please.', 'Go away. Go away.', 'Don’t move. Don’t breathe.', 'It hasn’t seen me.', 'Is it gone?', ...pray(1)], PRAYS = pray(6, 7, 8, 9), SHIES = WW.script.words('street-shies'), // and what some of them pray in hiding, one line after the other
    CHANGED = ['He changed! He changed!', 'You all saw it! You saw him!', 'It was a man! A man!', 'Look at his face! His face!', 'The farmer! It’s the farmer!', 'Look at his hands!', 'I’ve talked to that man!', 'It’s him! It was him all along!'], KNOWN = ['That’s him! That’s the wolf!', 'Don’t let him near you!', 'Keep that man away from me!', 'I saw you! I saw what you are!', 'Stop him! Somebody stop him!', 'Him, there! He’s the one!'],
    DARES = ['Let go! Let go, I say!', 'Get off! Get off that poor soul!', 'Give me that staff!', 'Hold on! I’m coming!', 'Hit it! Hit it on the nose!', 'Not one more! D’you hear?'], // whoever comes with a staff (js/wary.js)
    STONES = ['Get off! Go on, get!', 'Here! Over here, you brute!', 'Leave them alone!', 'Throw something! Anything!', 'There’s only one of it! Come on!', 'Not in my street!', 'Have that!', 'I’m not scared of you!'], WHOA = ['Whoa there! Whoa!', 'It’s after the horse!', 'Leave the cart! Leave it!', 'She won’t hold! I can’t hold her!', 'That’s my horse! My horse!', 'Get clear of the wheels!', 'She’s seen it! Whoa!'],
    WATCH_SEES = ['Wolf! Over here! Here!', 'To me! It’s the wolf! To me!', 'Everybody in! Bar the doors!', 'Help here! Bring lanterns!', 'Wolf! Wolf in the street!', 'I need men here! Now!'], DRUNK_SEES = ['What are you?', 'Go away. Go on. Please.', 'No. I’ve seen you before.', 'I’m not afraid. I’m not.', 'You’re not there. You’re not.', 'Take me, then.'],
    FETCH = ['Guards! Is anybody there?', 'Out of my way! I need the watch!', 'Which way did the guards go?', 'Come quick! Somebody, come quick!', 'Where are they? Where are the guards?', 'Don’t go that way! Go back!', 'My side. Oh, my side. Keep going.', 'I’m going! Hold on, I’m going!'], TOLD = { wolf: ['The wolf! $!', 'It’s $! Hurry!', 'Come on! $!', 'The wolf’s $!', '$! I saw it!', 'Quick! It’s $!'], dead: ['They’re dead! $!', 'A body! $!', 'It killed one $!', 'We found one $.'] },
    STARE = ['Where’s he off to?', 'Somebody’s late.', 'What’s he done, then?', 'What’s he running from?', 'He’ll fall, going like that.', 'Should we be running too?', 'Is somebody after him?', 'Slow down, you’ll hurt yourself!'], SHOVED = ['Oi! Eyes open!', 'Watch where you’re going!', 'That was my foot!', 'What’s your hurry?', 'You nearly had me over!', 'You could say sorry.', 'All right, no need to push!', 'Are you blind?'],
    MOURN = ['Who is it? Does anyone know?', 'We spoke only yesterday.', 'Somebody fetch a blanket.', 'Don’t look. Come away.', 'I know that coat. Oh no.', 'Close the eyes, somebody.', 'Where were the guards?', 'Somebody should say a prayer.', 'What was anybody doing out here?', 'Who’s going to tell the family?', 'Has anybody gone for the watch?'];
  /* Round a body that was eaten from. And then: who brings the sheet, the two who carry him off, and one of his own people. */
  const TORN = { find: ['Don’t look! Don’t look at it!', 'Oh God. What did that?', 'There’s not... it’s been at them!', 'Keep back! Keep them all back!'], mourn: ['Don’t let the family see this.', 'It fed. It stood here and it fed.', 'That’s no way to leave anybody.', 'I can’t. I can’t look at that.', 'No dog did that.', 'Cover it. For pity’s sake.', 'How do you wash that? How?'] },
    SHEET = ['Let me through. I have a sheet.', 'Stand back a bit. Let me cover it.', 'It’s our good one. Take it.'], BIER = { come: ['Make room. We’re here for the body.', 'Which end do you want?', 'We’ll take it from here.'], lift: ['On three. Slowly.', 'Have you got the feet?', 'Mind the head.'], walk: ['Slower. You’re walking too fast.', 'Don’t let the sheet slip.', 'Say nothing. Just walk.', 'Set it down a moment? No. Go on.'] },
    OWN = ['That’s my $! That’s mine!', 'Let me through! It’s my $!', 'Get up. Please get up.', 'My $ only went for bread.', 'Don’t cover the face. Not yet.'];
  /* Said by one alone, by what he does. */
  const LINES = {
    seller: ['Have a look. Looking’s free.', 'It’s dearer over there. Go and ask.', 'Hands off if you’re not buying!', 'I can’t go any lower than that.', 'Come on, who’s next?', 'Last few, then I’m off home!', 'I’ve been here since dawn.', 'There you are. Mind how you go.', 'No, that one’s sold.', 'What’ll it be?'],
    buyer: ['How much? For that?', 'What’ll you take for both?', 'It was a penny last week.', 'Is that today’s or yesterday’s?', 'No, the one underneath.', 'I can’t pay that.', 'That’s never a pound.', 'I’ll think about it.', 'Go on, then. Two.', 'I’ve only got a ha’penny.'],
    preacher: ['It could be the man next to you!', 'By day it has a man’s face!', 'You laugh now. Wait until dark!', 'Who saw it? And who said nothing?', 'I buried two this week. Two!', 'You at the back, you heard it too!', 'Don’t tell me it was a dog!', 'Somebody here knows who it is!', 'Pray first. Then bar the door!', 'Come closer. My voice is going.'],
    beggar: ['Anything. A crust will do.', 'I used to have a shop, you know.', 'Not today? Tomorrow, then.', 'I’ve not eaten since yesterday.', 'Careful, that’s my bowl.', 'God keep you anyway.', 'It’s cold down here on the stones.', 'Bless you. That’s supper.', 'Can you spare a farthing?'],
    porter: ['Mind your backs!', 'Coming through. It’s heavy.', 'Let me by, I can’t see my feet.', 'Don’t stop in front of me!', 'Let me set it down. One breath.', 'If I put it down I’ll never lift it.', 'He said that was the last one.', 'One side! One side, please!', 'My shoulder’s gone.', 'All this for a penny.'],
    docker: ['Heave! And again!', 'Easy. Easy! Down.', 'Not on my foot!', 'The tide won’t wait for us.', 'Who tied this? It’s coming undone.', 'That one’s the wine. Slowly.', 'How many more?', 'My back. Oh, my back.', 'Got it? Sure you’ve got it?', 'Hold it. Hold it!'],
    drunk: ['I’m going. I’m going home.', 'This was my door. It was.', 'There was a song. How did it go?', 'I had three of them. Three.', 'I loved her, you know. I did.', 'Don’t ask me what I saw.', 'Nobody’s waiting. Nobody.', 'I’ll just sit. Just for a bit.', 'I see it when I shut my eyes.', 'They said it was the fever.', 'Is it light yet?', 'I should have opened the door.', 'Who’s there? Who is that?', 'One more, and then I’ll sleep.'],
    watch: ['All barred in there? Good night, then.', 'Who’s that? Oh, it’s you. Go home.', 'That shutter’s loose, you know.', 'Stay out of the small lanes tonight.', 'Nobody about. Suits me.', 'Did something move? No.', 'It’s late. Come on, in you go.', 'I could do with some soup.', 'Get indoors. I won’t say it twice.', 'This one’s not barred! Bar it!'],
    well: ['She’s filling three. Three!', 'My arms will drop off.', 'After you. No, go on.', 'Is the rope stuck again?', 'Tastes of mud, this. Always has.', 'I was behind you, wasn’t I?', 'Not on my shoes!', 'Hurry up, I’ve left the pot on.', 'It wasn’t this slow yesterday.'],
    monk: ['Peace be with you.', 'We’re late. Walk faster, brother.', 'Bless you. Mind the puddle.', 'These sandals let the water in.', 'Two more to bury before dark.', 'Keep your voice down, brother.', 'We buried another one this morning.', 'The church is open, if you’re afraid.', 'I’ve lost my place in the psalm.'],
    stroll: ['Salt, onions... what was the other thing?', 'One more stall, then home.', 'I should have come earlier.', 'That’s the money gone, then.', 'I only came out for salt.', 'Everything’s dearer. Everything.'],
    barrow: ['Barrow! Mind your legs!', 'I only greased that wheel yesterday.', 'It pulls to the left. Stand clear.', 'Hold on. Let me get round you.', 'I can’t stop it once it’s rolling!', 'Who left that in the road?'],
    door: ['If I sit down, I won’t get up.', 'Nearly done. I said that an hour ago.', 'You see everything from this door.', 'You can smell the tanners today.', 'I can hear them arguing from here.', 'Look at the state of this street.', 'Where’s that cat got to?'],
    listener: ['What did he say?', 'He said that last week.', 'Shh. I’m listening.', 'How long has he been up there?', 'He’s right, though.', 'Is he nearly done? My back.', 'I can’t see past that hat.', 'Speak up! We can’t hear back here!'],
  }, WARES = {
    baker: ['Pies! Hot pies! Mind your fingers!', 'Still warm, this bread. Feel it.', 'Fresh loaves! Fresh this morning!', 'Yesterday’s are cheaper. Bit hard.', 'It’s not me, it’s the price of flour.'],
    fishwife: ['Herring! Two for a penny!', 'Eels! They were swimming this morning!', 'Smell it, go on. That’s fresh.', 'I’ll gut it for you if you like.', 'Cod’s all gone. I’ve got plaice.'],
    merchant: ['Feel that wool. Go on, feel it.', 'That’s from Flanders. Look at it.', 'Hold it up to the light. Go on.', 'The blue costs more. It’s the dye.', 'That’ll last you ten years.'],
    wife: ['Eggs! Laid this morning!', 'Cheese! Come and taste it!', 'Onions! Good big onions!', 'Apples! Sweet ones, no worms!', 'That’s my own honey. My own bees.'],
  };
  /* Scraps of talk from people who stand or walk together, and what they say of a minute ago. */
  const SCRAPS = {
    any: ['So I said, pay me first.', 'She never said that to your face.', 'It’s the damp. Gets in my knees.', 'The mill’s shut again. Another fine.', 'Rent’s up again. Up again!', 'He won’t talk about it. Not to me.', 'I counted the notches. One too many.', 'She’s still not speaking to him.', 'My sister’s lot are staying. All of them.', 'I’ve not sat down since I got up.', 'Don’t tell her I told you.', 'I’m only telling you what I heard.', 'Something was on our roof last night.', 'It took a whole sheep, they say.'],
    day: ['I’ve had one hour’s sleep. One.', 'It’s all right by day. It’s the nights.', 'You look worse than I do.', 'The dogs wouldn’t stop all night.', 'Twice the guards, and for what?', 'I’ll be home well before dark.'],
    inn: ['Whose place is that? Is he coming?', 'Don’t look round when it opens.', 'I’ll walk when it’s light.', 'He sat here every night.', 'Put some more on the fire.', 'I heard it from the roof of the mill.'],
    night: ['Walk me to my door, will you?', 'I only came out for some air.', 'We shouldn’t be standing about.', 'I hate this street after dark.', 'I said I’d be back by ten.', 'They’ll have bolted the door on me.'],
  }, NEWS = {
    nag: ['A horse is dead $.', 'There’s a cart $.', 'It killed the horse. In the shafts.', 'I heard her scream. I thought it was a woman.', 'What does he do now, without her?'],
    hurt: ['It hurt somebody $.', 'I heard them cry, $.', 'Still alive, they say.', 'I heard them calling. I didn’t go.', 'They carried somebody in, just now.'],
    wolf: ['It ran past me $.', 'I saw it $. Me!', 'It was $. Huge.', 'It was $, I hear.', 'I was $. I ran.', '$. Not long ago.', 'On two legs, I’m telling you.', 'It looked at me. Right at me.', 'As tall as that door, I swear.', 'Don’t take the short way home.'],
    dead: ['Somebody died $.', 'There’s a body $.', 'It’s &. Haven’t you heard?', '& is dead, they say.', 'I walked by there an hour ago.', 'Don’t go and look. I did.', 'I heard it. I stayed indoors.', 'That’s somebody’s family, that is.', 'I won’t sleep. Not after that.'],
    torn: ['It didn’t only kill &.', 'They wouldn’t lift the sheet.', 'Eaten from. $.', 'It was hungry, whatever it was.', 'I saw what was left. I wish I hadn’t.', 'They tied the sheet at both ends.'],
    horse: ['Horse went mad $.', 'Something scared that horse.', 'I nearly went under the wheels.', 'That horse smelled something.', 'Did you hear that horse scream?', 'That horse isn’t frightened of much.'],
  };
  /* A dead horse in the lane: whoever stands near when she is struck, whoever goes by, and he whose bread she was. */
  const NAG = {
    hit: ['The horse! Somebody help the horse!', 'Get her out of the shafts!', 'Not the horse!', 'Cut her loose! Cut the straps!', 'Oh, the poor beast.'],
    by: ['Mind the horse. Go round.', 'She pulled our wood up all winter.', 'Who’ll bring the flour now?', 'Somebody should take the straps off her.', 'She was a good horse. She never kicked.'],
    own: ['Eleven years I had her.', 'She’d have stopped for me. She always stopped.', 'No horse, no cart. No cart, no bread.', 'I ran. I left her standing there.', 'What do I tell them at home?', 'I still owe for her.'],
  };
  /* Two or three who answer one another: when, about what, and the turns, each with the number of the one who speaks. */
  const TALKS = [
    ['any', '', '0 They put the rent up again.', '1 By how much?', '0 He didn’t say. He just cut it.'],
    ['any', '', '0 Did you mend the roof?', '1 With what?', '0 I have two boards left. Come by.'],
    ['any', '', '0 My mother’s moving in with us.', '1 Is she ill?', '0 She won’t sleep alone now.'],
    ['any', '', '0 Are those your brother’s boots?', '1 They were.', '0 I’m sorry. I didn’t think.'],
    ['any', '', '0 I can’t pay him by Friday.', '1 None of us can.', '2 He knows that. That’s why it’s Friday.'],
    ['any', '', '0 Did they pay you at the hall?', '1 They took it off what I owe.', '0 And what do you owe now?', '1 More.'],
    ['any', '', '0 That cough’s no better.', '1 It’s only the smoke.', '0 It was only the smoke last week.'],
    ['any', '', '0 My cousin’s joined the guard.', '1 Now? Why?', '0 They took a year off his rent.'],
    ['any', '', '0 They’ve given the guards crossbows.', '1 Will it help?', '0 It helps them.'],
    ['any', '', '0 Do you still bar the shutters?', '1 And the chest against the door.', '0 We all sleep in one room now.'],
    ['any', '', '0 Your sister’s boy, how is he?', '1 He’s in service. He’s well placed.', '0 Yes. Yes, so is ours.'],
    ['day', '', '0 A penny! For that little loaf!', '1 They were bigger last year.', '0 And I still had to buy two.'],
    ['day', '', '0 It’ll rain before tonight.', '1 Then get the straw in.', '0 There’s nobody left to help me.'],
    ['day', '', '0 Are they still getting married?', '1 They’re waiting until it’s over.', '2 Until what’s over?'],
    ['day', '', '0 That farmer’s back again.', '1 Which farmer?', '0 Never sells a thing. Just looks.', '1 Don’t turn round. He’ll see you.'],
    ['day', '', '0 Who pays for all these guards?', '1 The guildhall does.', '0 And who pays the guildhall?'],
    ['day', '', '0 Four on the jury, all from our street.', '1 What did they say?', '0 They all said the same.'],
    ['night', '', '0 Quiet, isn’t it?', '1 Don’t say that.', '0 What? It is.', '1 You said that last time.'],
    ['night', '', '0 What are you doing out?', '1 Water. You?', '0 I heard a noise.', '1 That was me. I dropped the pail.'],
    ['night', '', '0 You did bar the back door?', '1 I thought you did.', '0 Come on. Quick.'],
    ['night', '', '0 You go first.', '1 Why me?', '0 It’s your street, not mine.'],
    ['night', '', '0 The watch have been by twice already.', '1 That’s good, isn’t it?', '0 They were walking very fast.'],
    ['night', '', '0 Aren’t you going in?', '1 They’re still at it in there.', '0 What about this time?', '1 The rent. It’s always the rent.'],
    ['inn', '', '0 Who sits there now?', '1 Nobody. Leave it.', '0 I only asked.', '1 Leave it empty.'],
    ['inn', '', '0 Are you walking home?', '1 Not before it’s light.', '2 Nor me.'],
    ['inn', '', '0 He had them take my bed.', '1 Osbert?', '0 He looked at the wall while they did it.'],
    ['inn', '', '0 Did you see her, by the well?', '1 She lays a place for him every day.', '0 Has nobody told her?', '1 Told her what?'],
    ['any', 'wolf', '0 You heard it too, then?', '1 I thought it was the wind.', '0 Wind doesn’t growl.'],
    ['any', 'wolf', '0 It’s somebody from round here.', '1 Don’t start that again.', '2 Well, who’s never home at night?', '0 That’s what I’m saying.'],
    ['any', 'wolf', '0 You look terrible. What is it?', '1 I saw it. I saw the thing.', '0 Where? Near here?', '1 $. I ran.'],
    ['any', 'wolf', '0 Did it see you?', '1 I don’t know. I didn’t wait.', '0 Then why are we standing here?'],
    ['any', 'wolf', '0 It was a big dog, that’s all.', '1 What dog stands up like that?', '2 I’ve got dogs. That wasn’t one.', '0 All right. What was it, then?'],
    ['any', 'wolf', '0 How big was it?', '1 It had to stoop at the door.', '0 Which door?', '1 Mine.'],
    ['any', 'wolf', '0 Where was it this time?', '1 $.', '0 I was just going that way.', '1 Well, go round.'],
    ['any', 'wolf', '0 My neighbour saw it on a roof.', '1 Whose roof?', '2 Does it matter? We all have one.'],
    ['day', 'wolf', '0 I’m not walking home alone.', '1 It’s broad daylight.', '0 It was daylight when it came.', '1 I’ll walk with you, then.'],
    ['day', 'wolf', '0 Did you hear it in the night?', '1 I heard a cat, maybe.', '0 That was no cat.', '1 I’m telling myself it was a cat.'],
    ['any', 'dead', '0 Did you see who it was?', '1 No. Only the shoes.', '0 And?', '1 Brown. Nearly new.'],
    ['any', 'dead', '0 The guards just stood there.', '1 What can they do? It’s done.', '2 They could go and catch it.'],
    ['any', 'dead', '0 They found one $.', '1 Who is it?', '0 &.'],
    ['any', 'dead', '0 It’s &.', '1 No. We spoke only today.', '0 I saw the face.'],
    ['day', 'dead', '0 Somebody should go and tell them.', '1 You go. You knew the family.', '0 I can’t. I wouldn’t know what to say.'],
    ['night', 'dead', '0 One more dead, $.', '1 That’s on my way home.', '0 Sleep at ours tonight.'],
    ['night', 'dead', '0 Who’s sitting with the body?', '1 Nobody. Nobody wants to.', '0 Then I will.', '1 Not on your own you won’t.'],
    ['any', 'torn', '0 Did they let you see &?', '1 No. Only the sheet.', '0 Be glad of that.'],
    ['any', 'torn', '0 It ate from the body.', '1 Who told you that?', '0 I carried one end.'],
    ['any', 'torn', '0 A dog kills. It doesn’t do that.', '1 What does, then?', '2 Something that was hungry.'],
    ['any', 'torn', '0 How will they bury &?', '1 Shut. With the lid nailed.'],
    ['any', 'horse', '0 Did you see that horse?', '1 See it? I jumped in a doorway.', '0 What set it off?', '1 I didn’t stop to look.'],
    ['any', 'horse', '0 That mare’s never shied in her life.', '1 She did just now.', '0 Then she smelled something.'],
    ['any', 'horse', '0 That cart nearly had me over.', '1 Did you see her eyes?', '2 Somebody should hold that horse.'],
    ['any', 'horse', '0 What was wrong with that horse?', '1 There was nothing there.', '2 There was, for her.'],
    ['day', 'missing', '0 Have you seen &?', '1 Not since last night.', '0 The bed’s not slept in.'],
    ['day', 'missing', '0 & hasn’t been out all day.', '1 Somebody should knock.', '0 I knocked.'],
    ['any', 'missing', '0 No word of &?', '1 Nothing.', '0 And the watch?', '1 They said they’d look.'],
    ['any', 'missing', '0 Where’s & today?', '1 I thought you knew.', '2 I thought so too.'],
    ['night', 'missing', '0 & went out for water.', '1 When?', '0 Before the bell.', '1 Get your coat. We’ll look.'],
    ['night', 'missing', '0 & isn’t back yet.', '1 Not by the lane at the wall?', '2 Nobody goes that way now.'],
    ['night', 'missing', '0 Still not home?', '1 No. I’ve kept the soup warm.', '0 & will be in the tavern.', '1 I’ve asked there.'],
  ], HAGGLE = [
    ['any', '', '0 Is that all wool?', '1 Half. I’ll not lie to you.', '0 What does half cost?'],
    ['any', '', '0 I haven’t got the money on me.', '1 Then bring it tomorrow.', '0 If I can.'],
    ['any', '', '0 My mother always came to you.', '1 I heard about her. I’m sorry.'],
    ['any', '', '0 Is this one bruised?', '1 A little. Take two.', '0 I can only pay for one.'],
    ['any', '', '0 If I take three?', '1 Then I can take a farthing off.', '0 I’ll take two.'],
    ['any', '', '0 Did you hear about last night?', '1 I’ve heard nothing else all day.', '0 So? Is it true?', '1 Ask those who aren’t here.'],
    ['any', '', '0 What d’you want for this?', '1 Tuppence.', '0 I’ll give you a penny.', '1 I paid more than that myself.'],
    ['any', '', '0 It was cheaper last week.', '1 Last week there was no toll on it.', '0 Whose toll?', '1 Don’t ask me that here.'],
    ['any', '', '0 The last one was mouldy.', '1 It’s the damp in the store.', '0 I still had to eat it.'],
    ['any', '', '0 Can you put one by for me?', '1 Till when?', '0 Till noon.', '1 Noon, then. No later.'],
  ];
  /* Between the street, 0, and somebody behind a shutter, 1. */
  const WINDOW = {
    watch: [['night', '', '0 You up there! Put that light out!', '1 My mother’s ill. Leave it.', '0 Sorry. Good night, then.'], ['night', '', '0 All well up there?', '1 We’re all here. I’ve counted.'], ['night', '', '0 Is that door barred?', '1 It is. Is it still out there?', '0 Go to sleep.']],
    walker: [['night', '', '0 Is my brother with you?', '1 He left when it got dark.', '0 He never came home.'], ['night', '', '0 It’s only me. Open up!', '1 Say something else.', '0 It’s me. Please.', '1 Wait. I’ll get the bar.'], ['night', '', '0 Can I wait in your doorway?', '1 Not tonight. Go home.']],
    drunk: [['night', '', '0 Let me in! It’s me!', '1 You don’t live here any more.'], ['night', '', '0 I can see your light!', '1 Then you know we’re awake. Go.']],
  };
  /* Out of the dark behind a shutter, by what goes on outside. */
  const SILL = {
    quiet: ['Come to bed. It’s late.', 'Is the door barred? Go and look.', 'Is he breathing? Hold the light.', 'Did you count them?', 'That shutter won’t hold.', 'What are you doing up?', 'I can’t sleep.', 'It’s nobody. Go back to sleep.'],
    street: ['Go home! People are asleep!', 'Quiet down there!', 'Who’s there? I’ve got a stick!', 'I’m not opening. Go home.', 'Is that you? You’re late.', 'Some of us get up at four!'],
    roof: ['There’s something on the roof.', 'That’s no cat. Listen.', 'It’s stopped. Right above us.', 'There goes another tile.', 'Come away from the window.', 'It’s right over us. Don’t move.'],
    scream: ['Don’t open it! Don’t you dare!', 'Somebody’s out there. We can’t.', 'Blow out the light!', 'Push the chest against the door.', 'Are we all in? All of us?', 'I can’t let you in. I’m sorry!', 'Is it gone? No, don’t look!', 'It was right outside. Right outside.'],
    bell: ['That’s the bell. Stay in bed.', 'There they go. Hear the boots?', 'Let them run. We’re staying here.'],
    drunk: ['Stop that singing!', 'Go and sing at your own door!', 'He sang that to his boy. Let him.'],
  };
  /* To somebody by name: his people who look for him, whoever is too frightened to talk, and whoever has nothing more to say. */
  const ASK = ['&! Where are you?', 'Has anybody seen &?', '&? Is that you?', 'I’m looking for &.', '&! Come home!', 'Please. Have you seen &?'],
    NOT_NOW = ['Not now. Let me by.', 'Don’t stop me. Please.', 'I can’t. I have to get home.', 'Get indoors. Don’t stand here.', 'Not here. Not after that.'], NOD = ['I’ve said enough.', 'That’s all I know.', 'I must get on.', 'Mind how you go.', 'Leave me be now.'];
  /* The watchman: what he adds to the hour, and what he calls on the stroke of it. */
  const CLOCK = ['midnight', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], STROKE = {
    0: ['Midnight! Second watch, out you come!', 'Midnight! Stay in, all of you!'],
    1: ['One o’clock! Go back to sleep!', 'One o’clock! Go home, whoever you are!'],
    2: ['Two o’clock! Three hours to go!', 'Two o’clock, and I’m still walking!'],
    3: ['Three o’clock! Sleep while you can!', 'Three o’clock! Two hours till light!'],
    4: ['Four o’clock! Bakers, get up!', 'Four o’clock! Not long till light!'],
    22: ['Ten o’clock! Cover your fires!', 'Ten o’clock! Doors shut, please!'],
    23: ['Eleven o’clock! Go to bed!', 'Eleven o’clock! Keep your doors barred!'],
  }, SKY = {
    clear: [', and a clear sky!', ', clear and cold!', ', and the stars are out!', ', and a dry night!'],
    rain: [', and it’s raining!', ', and still raining!', ', and I’m wet through!', ', and wet underfoot!'],
    storm: [', and a foul night!', ', and that’s thunder!', ', and it’s blowing hard!', '! Tie your shutters!'],
    fog: [', and thick fog!', ', and I can’t see my hand!', ', fog up from the river!', '! Carry a light!'],
    quiet: [', and all’s well!', ', and nothing seen!'],
    wolf: ['! Wolf seen $!'],
    dead: ['! One dead $!'],
    torn: ['! One dead $!'],
    hurt: ['! One hurt $!'],
  };
  /* What people say who have the wolf before them, by the moment, and some of it by who they are (of). js/wary.js asks for it; the lines above are for a whole street that runs. */
  const VICTIM = {
    seen: ['God, no.', 'What is that?', 'Don’t run. Don’t... run!', 'It’s real. It’s real.', 'Its eyes. Look at its eyes.', 'Mother...'],
    fallen: ['No. No, stay back.', 'My foot! Wait!', 'Get up. Get up, get up!', 'Not me. Please, not me.', 'Stay there. Stay away!'],
    beg: ['Please.', 'I’ve done nothing. Nothing!', 'Take the purse. Take it!', 'Don’t. Please don’t.', 'I won’t tell. I won’t say a word.', 'Let me go home. Please.', 'I have a daughter.', 'You were a man once. Weren’t you?', ...pray(3)],
    held: ['Please. I can’t breathe.', 'Help me!', 'Somebody!', 'I don’t want to die.', 'They’re waiting for me at home.', 'What do you want? What do you want?', 'Not here. Not like this.'],
    drag: ['Hold on to me! Somebody!', 'Not in there! No!', 'Don’t let it take me!', 'Where’s it taking me?', 'My hands. My hands!', 'Please, somebody look out!'],
    freed: ['It let me go...', 'I’m going. I’m going.', 'Don’t follow me. Please.', 'Thank you. Oh God, thank you.', 'Why? Why did it let go?'],
    sob: ['I want to go home.', 'I can’t stop shaking.', 'It looked right at me.', 'I couldn’t move. I couldn’t.', ...pray(4)],
    hammer: ['Open up! Please, open up!', 'I know you’re in there!', 'It’s behind me! Open!', 'For pity’s sake, the door!'], locked: ['They won’t open. They won’t.', 'You’d leave me out here?'],
    pulls: ['Up! Come on, up!', 'Give me your hand. Now!', 'Don’t look at it. Run with me.', 'I’m not leaving you here!'], witness: ['It’s got somebody!', 'Let them go! Let them go!', 'Do something! Somebody!', 'It’s dragging them off!'],
    of: { wife: ['Who’ll look after my mother?','My children are asleep. Please.'], old: ['Not at my age. Not like this.', 'I’m old. I’m no use to you.'], smith: ['I’ll break your jaw! Let go!', 'I have a wife. Let go of me!'], porter: ['My brother’s right behind me!', 'I’ve carried worse than you. Let go!'], carter: ['My horse is waiting. Please.', 'The cart’s yours. Take it all.'], merchant: ['I can pay. Anything. I can pay.', 'There’s silver on my belt. Take it!'], baker: ['The oven’s lit. They’ll look for me.', 'My boy can’t run the shop alone.'], fishwife: ['Get your teeth off me!', 'Who’ll feed them? Who’ll feed them?'], monk: ['Not yet. Please, not yet.', 'I am not ready.'], beggar: ['There’s nothing on me. Nothing!', 'Nobody will even ask for me.'], clerk: ['I only write things down!', 'I never hurt anybody.'], drunk: ['This isn’t real. Wake up.', 'I’ll never drink again. Never.'] },
  };
  /* Somebody hurt: with the wolf there, alone, and dragged by it. Then those who see him, and the friend who comes. */
  const HURT = { near: ['No, no...', 'Get it away from me!', 'Help me!', 'Somebody! Please!', 'It’s still here!'], alone: ['Help...', 'I can’t get up.', 'Is anybody there?', 'I’m down here...', 'Don’t leave me here.', 'I can’t feel my leg.', 'Just to the door. Just to the door.', 'I’m all right. I’m all right. Oh God.'], drag: ['Let go!', 'It’s got my leg!', 'No! No!', 'Help! Help me!'], see: ['Somebody’s hurt!', 'Help them! Quick!', 'Fetch the watch!', 'It got somebody!'], come: ['I’m coming!', 'Hold on!', 'I see you. Stay still.'], lift: ['I’ve got you. I’ve got you.', 'Give me your arms.', 'Hold on to me. Don’t let go.'], haul: ['Push with your good leg. Push!', 'God, you’re heavy. Come on.', 'Don’t look at it. Look at me.', 'Nearly there. Nearly at the door.', 'I’m not leaving you. Stop it.', 'You’re not dying. Come on.'], left: ['It’s back!', 'Forgive me!', 'I can’t hold you!'] };
  const rnd = WW.rnd, pick = (s, l) => l[(rnd(s) * l.length) | 0], between = (s, a, b) => a + (b - a) * rnd(s), alive = (o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone' && o.mode !== 'dead', reach = (o, p) => max(abs(o.x - p.x), abs(o.y - p.y));

  /* Agnes and Kester. `turn` is what she says when he steps before her, `comes` what Kester says when his father comes home, `agnes` and `wat` when there is nothing more to tell, `deaf` what Kester says when he calls her from behind, `hers` and `his` what they say to each other. */
  const HIS = {
    turn: ['Oh. It’s you. Good.', 'How long have you been standing there?', 'I thought that was you.', 'Stand still. Let me look at you.', 'You’re in my light. No, stay.', 'Wait. Nineteen. Now, what is it?'],
    comes: ['Father. I saw you coming.', 'I knew it was you. It’s how you walk.', 'Look. I’ve got something to show you.', 'Did you bring anything?', 'You were a long time.', 'I’ll go with you.', 'There’s still a bowl for you.', 'I saved you a bit of mine.'],
    agnes: ['Nothing new. Stay, if you like.', 'That’s all there is today.', 'Mm. I’m counting.', 'Later. My hands are full.', 'Go on. We’ve both got work.', 'That was all. Are you warm enough?'],
    wat: ['Nothing else happened.', 'That was all of it.', 'Wait. I’m not finished.', 'Ask me after supper.', 'You can just stay here.', 'I don’t know any more.'],
    deaf: ['She can’t hear that. Go round to the front.', 'Stand where she can see you.', 'You don’t have to shout. She has to see it.', 'Not from there. She won’t turn round.'],
    hers: ['Look at me when you say it.', 'Let me see those hands.', 'You’ve grown out of that sleeve.', 'Stay where I can see you.'], pail: ['Not so full next time. Go twice.'], horse: ['The shavings go in the fire, after.'], indoors: ['Hood on when you go out, Kester.', 'Have you eaten yours?'],
    his: ['I said, the pail’s full!', 'There’s only one egg!', 'The well! I was at the well!', 'No, the other one! That one!', 'I’ve washed them! Both of them!', 'I shut the door, Mother! I did!', 'I put it on the chest! The chest!', 'I’m not cold! Feel!'],
  };
  /* What she counts, and it is always right: `parts` make `sum`. */
  const SUMS = [
    { at: 'hearth', parts: [1, 1, 1], sum: 3, say: ['One for him. One for the boy. One for me.', 'Three bowls.'] },
    { at: 'hearth', parts: [2, 1], sum: 3, say: ['Two logs now. One for the night.', 'Three logs.'] },
    { at: 'hearth', parts: [8, -2], sum: 6, say: ['Eight logs by the wall. Less two.', 'Six left.'] },
    { at: 'hearth', parts: [3, 4], sum: 7, say: ['Three big onions. Four small.', 'Seven.'] },
    { at: 'hearth', parts: [4, 5], sum: 9, say: ['Four ladles of water. And five.', 'Nine. It’ll stretch.'] },
    { at: 'hearth', parts: [6, -1], sum: 5, say: ['Six turnips. Less one, it’s soft.', 'Five.'] },
    { at: 'hearth', parts: [10, 10], sum: 20, say: ['Ten times round. And ten.', 'Twenty. Leave it now.'] },
    { at: 'hearth', parts: [12, -5], sum: 7, say: ['Twelve bits of kindling.', 'Less five for the morning.', 'That leaves seven.'] },
    { at: 'hearth', parts: [10, -3], sum: 7, say: ['Ten days of barley. Less three.', 'Seven days.'] },
    { at: 'table', parts: [6, -4], sum: 2, say: ['Six eggs. Less four for the rent.', 'Two left.'] },
    { at: 'table', parts: [7, 7], sum: 14, say: ['Seven stitches.', 'Turn it. Seven more.', 'Fourteen.'] },
    { at: 'table', parts: [4, 2, 1], sum: 7, say: ['Four, the rent. Two, the oven. One, the mill.', 'Seven. I did it twice.'] },
    { at: 'table', parts: [11, -3], sum: 8, say: ['Eleven apples. Less three with worms.', 'Eight good ones.'] },
    { at: 'table', parts: [3, 2, -1], sum: 4, say: ['Three rushlights, and two.', 'Less one for tonight.', 'Four.'] },
    { at: 'table', parts: [5, 6], sum: 11, say: ['Five pegs here. Six in the basket.', 'Eleven.'] },
    { at: 'table', parts: [12, -7], sum: 5, say: ['Twelve days to the rent. Less seven gone.', 'Five days.'] },
    { at: 'table', parts: [20, -6], sum: 14, say: ['Twenty beans. Less six with holes.', 'Fourteen left.'] },
    { at: 'table', parts: [6, 6, 6], sum: 18, say: ['Six threads across. Six. And six.', 'Eighteen. That’ll hold.'] },
    { at: 'table', parts: [9, -2], sum: 7, say: ['Nine eggs this week. Less two for the oven.', 'Seven eggs.'] },
    { at: 'well', parts: [9, 9], sum: 18, say: ['Nine pulls. Breathe.', 'And nine.', 'Eighteen.'] },
    { at: 'well', parts: [2, 2], sum: 4, say: ['Two pails for the pot. Two for washing.', 'Four pails.'] },
    { at: 'well', parts: [5, -1], sum: 4, say: ['Five pails. Less the one Kester spilt.', 'Four, then.'] },
    { at: 'well', parts: [1, 2], sum: 3, say: ['One pail to drink. Two for the trough.', 'Three pails.'] },
    { at: 'well', parts: [11, -2], sum: 9, say: ['Eleven knots in the rope. Less two, worn.', 'Nine.'] },
    { at: 'well', parts: [6, 5], sum: 11, say: ['Six staves in the pail. Five more behind.', 'Eleven staves.'] },
    { at: 'well', parts: [3, 3, 2], sum: 8, say: ['Three pails. Three. And two.', 'Eight. The trough’s full.'] },
  ];

  const NUMBER = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

  // ==== What the town offers. Worked out once for a world, never saved ===========
  function plan() {
    const w = geo.world; if (w.town) return w.town; let D = WW.dice(w.seed * 31 + 5); const g = w.streets, S = w.spots, P = (w.town = { edges: [], of: g.nodes.map(() => []), doors: [], cells: new Map(), posts: [], groups: 0, hops: {}, well: null, stalls: w.stalls || [], quay: null });
    g.edges.forEach((e, i) => {
      const a = g.nodes[e.a], b = g.nodes[e.b], L = hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, E = { i, a: e.a, b: e.b, w: e.w, name: e.name, ax: a.x, ay: a.y, bx: b.x, by: b.y, L, ux, uy, nx: -uy, ny: ux, h: atan2(uy, ux), side: e.w / 2 - 7, doors: [], wild: /wood|bridge/.test(e.name), village: !!e.village };
      while (E.side > 18 && !open(E)) E.side -= 7; E.busy = /wood/.test(e.name) ? 0.1 : e.name === 'the bridge' ? 0.4 : e.w >= T.wide ? 2.7 : e.w > 150 ? 1.25 : 0.9; P.edges.push(E); P.of[e.a].push(i); P.of[e.b].push(i);
    });
    function open(E) { for (let t = 20; t < E.L - 20; t += 24) for (const k of [-1, 1]) { const x = E.ax + E.ux * t + E.nx * E.side * k, y = E.ay + E.uy * t + E.ny * E.side * k; if (!geo.clear(x, y, 11, w.ground(x, y), 60)) return false; } return true; }
    for (const h of w.houses) { if (h.room) continue; /* there one goes in for real */ const x = h.door[0] + h.out[0] * 6, y = h.door[1] + h.out[1] * 6; if (!geo.clear(x, y, 10, w.ground(x, y), 60)) continue; const E = streetAt(P, x, y); if (!E || abs(lat(E, x, y)) > E.w / 2 + 30) continue; const d = { i: P.doors.length, x, y, dx: h.door[0], dy: h.door[1], out: atan2(h.out[1], h.out[0]), h: h.h === undefined ? w.houses.indexOf(h) : h.h, e: E.i, t: (x - E.ax) * E.ux + (y - E.ay) * E.uy, k: sign(lat(E, x, y)) }; P.doors.push(d); E.doors.push(d); const c = floor(x / 400) + ',' + floor(y / 400); if (!P.cells.has(c)) P.cells.set(c, []); P.cells.get(c).push(d); }
    const room = (x, y, r) => geo.clear(x, y, r || 13, w.ground(x, y), 60), post = (o) => { if (!room(o.x, o.y, o.r || 11)) return null; o.i = P.posts.length; o.k = D(); P.posts.push(o); return o; }, group = (x, y, n, day, night) => { const g0 = P.groups++, a0 = D() * 6; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 2 * PI + (D() - 0.5) * 0.3, R = n > 2 ? 27 : 19; post({ job: 'talk', act: 'talk', x: x + cos(a) * R, y: y + sin(a) * R, a: a + PI, day, night, g: g0, n: i, of: n, stay: [35, 110] }); } };
    // The market: sellers behind, buyers in front, somebody shouting from the steps of the cross, a queue at the well
    P.stalls.forEach((q, i) => { const c = cos(q.a), n = sin(q.a), o = { job: 'seller', act: 'call', x: q.x + n * 44, y: q.y - c * 44, a: q.a + PI / 2, day: 0.97, night: 0 /* the stalls are cleared at the bell */, r: 9, stall: i }; q.front = [-28, 0, 28].map((u) => [q.x + u * c - 45 * n, q.y + u * n + 45 * c]).filter((f) => room(f[0], f[1], 9)); q.face = q.a - PI / 2; post(o); });
    const cross = w.parts.find((p) => p.kind === 'cross'), well = w.parts.find((p) => p.kind === 'well');
    if (cross) { P.posts.push({ i: P.posts.length, k: 0, job: 'preacher', act: 'preach', x: cross.x + 6, y: cross.y + cross.hw - 22, z: cross.top, a: PI / 2, day: 1, night: 0 }); for (let i = 0; i < 13; i++) { const row = i < 5 ? 0 : 1, a = PI / 2 + ((row ? i - 5 : i) - (row ? 3.5 : 2)) * (row ? 0.27 : 0.33) + (D() - 0.5) * 0.1, R = cross.hw + 42 + row * 34 + D() * 10; post({ job: 'listener', act: 'listen', x: cross.x + cos(a) * R, y: cross.y + sin(a) * R, a: a + PI, day: 0.95, night: 0, stay: [30, 120] }); } }
    if (well) { let best = null; for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * PI, l = []; for (let i = 0; i < 8; i++) { const R = well.hw + 15 + i * 25, b = a + i * 0.05, x = well.x + cos(b) * R, y = well.y + sin(b) * R; if (!room(x, y, 12)) break; l.push([x, y]); } if (!best || l.length > best.length) best = l; } if (best && best.length > 3) P.well = { x: well.x, y: well.y, line: best }; }
    // Beggars where many pass, hands at the river, and work done outside the door
    for (const k of ['gate', 'north', 'church']) if (S[k]) { const E = streetAt(P, S[k].x, S[k].y); let n = 0; for (let j = 0; j < 40 && n < 2; j++) { const t = k === 'church' ? D() * E.L : (E.a === nodeAt(g, S[k]) ? 170 + j * 14 : E.L - 170 - j * 14), f = (j % 2 ? 1 : -1) * E.side, x = E.ax + E.ux * t + E.nx * f, y = E.ay + E.uy * t + E.ny * f; if (hypot(x - S[k].x, y - S[k].y) < 900 && post({ job: 'beggar', act: 'beg', x, y, a: atan2(-E.ny * f, -E.nx * f), day: 0.9, night: 0.5, e: E.i })) n++; } }
    const quay = WW.LAND && WW.LAND.QUAY; if (quay) for (const j of w.parts) if (j.kind === 'jetty') for (let i = 0; i < 4; i++) { const x0 = j.x + (i - 1.5) * 34, x1 = j.x + (i - 1.5) * 95 + (D() - 0.5) * 40, y0 = quay - 22, y1 = quay - 120 - D() * 50; if (room(x1, y1)) post({ job: 'docker', act: 'work', x: x0, y: y0, a: PI / 2, to: [x1, y1], day: 0.95, night: 0.12 }); }
    const work = (village) => { for (const d of P.doors) if (d.h % 4 === 1 && !P.edges[d.e].wild && P.edges[d.e].village === village) { const E = P.edges[d.e], u = d.t + (d.h % 8 === 1 ? 20 : -20), f = d.k * E.side, act = ['sweep', 'work', 'spin', 'carve'][(d.h >> 2) % 4]; post({ job: 'door', act, x: E.ax + E.ux * u + E.nx * f, y: E.ay + E.uy * u + E.ny * f, a: act === 'sweep' ? E.h : d.out, day: 0.7, night: 0.06, e: E.i, door: d.i, stay: [40, 150] }); } };
    // Knots of people talking: along the walls where carts leave room, in the round on open ground
    const knots = (village) => { for (const E of P.edges) if (!E.wild && E.village === village) for (let t = 180 + D() * 200; t < E.L - 160; t += 300 + D() * 420 / (E.busy > 2 ? 2 : 1)) { const k = D() < 0.5 ? -1 : 1, n = E.w >= T.wide && D() < 0.55 ? 3 : 2, g0 = P.groups++, tav = E.w > 140 && D() < 0.22; for (let i = 0; i < n; i++) { const u = t + (i === 2 ? 0 : i ? 17 : -17), f = k * (i === 2 ? E.side - 21 : E.side), x = E.ax + E.ux * u + E.nx * f, y = E.ay + E.uy * u + E.ny * f; post({ job: tav ? 'drunk' : 'talk', act: tav ? ['drink', 'sing', 'sleep'][i] : 'talk', x, y, a: i === 2 ? atan2(E.ny * k, E.nx * k) : i ? E.h + PI : E.h, day: tav ? 0.12 : 0.72, night: tav ? 0.8 : 0.1, g: g0, n: i, of: n, e: E.i, stay: tav ? [60, 200] : [30, 100] }); } } }; work(false); knots(false);
    for (const [q, r, n] of [[S.market, 620, 9], [S.church, 420, 4], [S.hall, 260, 2]]) if (q) for (let i = 0, m = 0; i < 80 && m < n; i++) { const a = D() * 6.28, R = sqrt(D()) * r, x = q.x + cos(a) * R, y = q.y + sin(a) * R; if (!room(x, y, 62) || P.posts.some((o) => abs(o.x - x) < 90 && abs(o.y - y) < 90) || (P.well && hypot(x - P.well.x, y - P.well.y) < 270)) continue; const E = streetAt(P, x, y); if (abs(lat(E, x, y)) < E.w / 2 + 30) continue; group(x, y, 2 + ((D() * 3) | 0), 0.85, 0.06); m++; }
    D = WW.dice(w.seed * 31 + 7); work(true); knots(true); // the village comes last and with its own dice, so that the town keeps its places
    // The tavern: two to a bench, two who stand at the counter, and the keeper behind it. `via` is the end of the bench, where one gets in and out
    const inn = (w.rooms || []).find((q) => q.kind === 'tavern'); if (inn) {
      const c = cos(inn.a), n = sin(inn.a), at = (u, v) => [inn.x + u * c - v * n, inn.y + u * n + v * c], put = (job, act, u, v, a, o) => { const [x, y] = at(u, v); P.posts.push(Object.assign({ i: P.posts.length, k: D(), job, act, x, y, a: inn.a + a, room: inn.id, stay: [120, 420] }, o)); };
      for (const [u, v] of [[-87, -75], [-87, 75], [87, 75]]) { const g = P.groups++; let i = 0; for (const e of [-21, 21]) for (const m of [-13, 13]) put('guest', 'sit', u + m, v + e, e < 0 ? PI / 2 : -PI / 2, { via: at(u < 0 ? -42 : 42, clamp(v + e, -88, 88)), g, n: i++, of: 4, day: 0.3, night: 0.86 }); }
      const g = P.groups++; put('guest', 'drink', 25, -74, 0, { g, n: 0, of: 3, day: 0.2, night: 0.7 }); put('guest', 'drink', 25, -44, 0, { g, n: 1, of: 3, day: 0.2, night: 0.7 }); put('keeper', 'work', 75, -50, PI, { g, n: 2, of: 3, day: 1, night: 1, stay: undefined });
    }
    for (const o of P.posts) if (o.e === undefined) o.e = streetAt(P, o.x, o.y).i; P.his = hisPlaces(w);
    P.market = S.market ? nodeAt(g, { x: S.market.x - 400, y: S.market.y - 700 }) : 0; P.church = S.church ? nodeAt(g, S.church) : 0; P.landing = []; g.nodes.forEach((n, i) => { if (P.of[i].some((e) => /Quay/.test(P.edges[e].name))) P.landing.push(i); });
    rails(P); if (WW.names) settleIn(P); P.round = WW.names && P.his ? wayRound(P) : null; P.lodge = P.round ? lodging(w) : null; P.bowls = P.round ? bowlPlace(P) : null; P.wash = WW.names ? washPlace(P) : null; return P;
  }
  /* Where Agnes and Kester are by day: at what stands in his home, before its door and at the well. [x, y, which way they face]; `via` is the end of the bench. null: there is no such home. */
  const within = (w, R) => { const c = cos(R.a), n = sin(R.a); return { at: (u, v) => [R.x + u * c - v * n, R.y + u * n + v * c], thing: (kind) => { const q = w.parts.find((o) => o.room === R.id && o.kind === kind); return q && [(q.x - R.x) * c + (q.y - R.y) * n, (q.y - R.y) * c - (q.x - R.x) * n, q.hw, q.hd]; } }; }; // places in a room in its own measures, and where a thing stands in it
  function hisPlaces(w) {
    const R = (w.rooms || []).find((q) => q.kind === 'home'), W = w.village && w.parts.filter((q) => q.kind === 'well').sort((a, b) => hypot(a.x - w.village.x, a.y - w.village.y) - hypot(b.x - w.village.x, b.y - w.village.y))[0]; if (!R || !W) return null; const { at, thing } = within(w, R);
    const H = thing('hearth'), B = thing('table'), S = thing('bench'), [F, G] = R.doors, k = H && sign(H[0]); if (!H || !B || !S || !G) return null; const door = (q, m, side) => [q.x + cos(q.a) * m - sin(q.a) * side, q.y + sin(q.a) * m + cos(q.a) * side], round = (m) => { const a = atan2(F.y - W.y, F.x - W.x) + m, R1 = W.hw + 15; return [W.x + cos(a) * R1, W.y + sin(a) * R1, a + PI]; }, into = R.a + (k > 0 ? 0 : PI), v = sign(B[1]);
    return { x: R.x, y: R.y, room: R.id, well: round(-0.5), draw: round(0.9), hearth: [...at(H[0] - k * (H[2] + 13), H[1]), into], table: [...at(B[0] - k * (B[2] + 13), B[1]), into], bench: [...at(S[0] - k * 7, S[1]), R.a + v * PI / 2], via: at(S[0] - k * (S[2] + 12), S[1] - v * 3), fire: [...at(H[0] - k * (H[2] + 12), H[1] + v * (H[3] + 10)), into], step: [...door(F, 34, -44), F.a], out: [...door(G, 60, 0), G.a + PI], front: [F.x, F.y, F.a] };
  }
  /* The steward's room over Fish Street: `via` the end of his bench, `seat` where he sits at the table, `pegs` where the sticks are hung up; [x, y, which way they face, how high]. null: there is no such room. */
  function lodging(w) {
    const R = (w.rooms || []).find((q) => q.kind === 'steward'); if (!R) return null; const { at, thing } = within(w, R), S = thing('bench'), B = thing('table'), v = sign(B[1] - S[1]), to = (u, y, a) => [...at(u, y), R.a + a, R.floor];
    return { x: R.x, y: R.y, z: R.floor, room: R.id, via: to(S[0] + S[2] + 12, S[1] + v * 3, (v * PI) / 2), seat: to(S[0], S[1], (v * PI) / 2), pegs: to(R.hw - 27, -5, 0) };
  }
  /* The steward's way through the village: from the door furthest from Tom's home always to the next nearest, and Tom's own last. For each door the places before it, as x, y and which way one looks: `knock` where his man knocks, `sticks` where he stands afterwards, `osbert`, and `house` for whoever comes out. */
  function wayRound(P) {
    const H = P.his, S = geo.world.spots, left = P.doors.filter((d) => P.edges[d.e].village), l = [], stop = (door, e, x, y, a) => { const c = cos(a), n = sin(a), at = (f, r) => [x + c * f - n * r, y + n * f + c * r, a + PI], q = { door, e, x, y, a, knock: at(26, 8), sticks: at(58, 36), osbert: at(54, -10), house: at(14, 0) }; q.house[2] = a; l.push(q); };
    let c = [H.x, H.y], far = -1; while (left.length) { let b = 0, bv = 1e9; left.forEach((d, i) => { const v = hypot(d.x - c[0], d.y - c[1]) * far; if (v < bv) { bv = v; b = i; } }); far = 1; const d = left.splice(b, 1)[0]; c = [d.x, d.y]; stop(d.i, d.e, d.dx, d.dy, d.out); }
    if (!l.length) return null; const [x, y, a] = H.front; stop(-1, streetAt(P, x, y).i, x, y, a); l.away = S.gate ? [S.gate.x, S.gate.y, 0] : l[0].osbert; return l;
  }
  /* Everybody who lives here (names.js), the same people every night, and lists of those without a place of work of their own. */
  function settleIn(P) { const F = (P.folk = WW.names.make(geo.world.seed, { homes: P.doors.map((d) => ({ door: d.i, village: P.edges[d.e].village })), stalls: P.stalls.length })), by = (P.by = { town: [], village: [] }); for (const f of F.folk) if (!f.trade && f.kind !== 'burner' && f.kind !== 'poacher') { if (f.village) by.village.push(f.id); else { if (f.home !== null) by.town.push(f.id); (by[f.kind] = by[f.kind] || []).push(f.id); } } }
  const lat = (E, x, y) => (x - E.ax) * E.nx + (y - E.ay) * E.ny, nodeAt = (g, q) => { let b = 0, bd = 1e9; g.nodes.forEach((n, i) => { const d = hypot(n.x - q.x, n.y - q.y); if (d < bd) { bd = d; b = i; } }); return b; };
  function streetAt(P, x, y) { let best = null, bd = 1e9; for (const E of P.edges) { const t = clamp((x - E.ax) * E.ux + (y - E.ay) * E.uy, 0, E.L), d = hypot(x - E.ax - E.ux * t, y - E.ay - E.uy * t) - E.w / 2; if (d < bd) { bd = d; best = E; } } return best; }
  /* From every node, the street to take toward one place. */
  function hop(P, to) { if (P.hops[to]) return P.hops[to]; const n = P.of.length, d = new Array(n).fill(1e9), via = new Array(n).fill(-1), done = new Array(n).fill(false); d[to] = 0; for (;;) { let c = -1; for (let i = 0; i < n; i++) if (!done[i] && d[i] < 1e9 && (c < 0 || d[i] < d[c])) c = i; if (c < 0) break; done[c] = true; for (const i of P.of[c]) { const E = P.edges[i], o = E.a === c ? E.b : E.a, v = d[c] + E.L * (E.busy > 2 ? 0.8 : 1); if (v < d[o]) { d[o] = v; via[o] = i; } } } return (P.hops[to] = via); }

  // ==== Who is near whom: squares of 64, filled again every step ==================
  const CELL = 64; let gw = 0, gh = 0, head = new Int32Array(0), link = new Int32Array(1024); const used = [], ents = [];
  function crowdGrid(s) {
    const W = geo.world, p = s.player; if (gw !== Math.ceil(W.W / CELL) || gh !== Math.ceil(W.H / CELL)) { gw = Math.ceil(W.W / CELL); gh = Math.ceil(W.H / CELL); head = new Int32Array(gw * gh).fill(-1); used.length = 0; }
    for (const c of used) head[c] = -1; used.length = 0; ents.length = 0;
    for (let k = 0; k < 2; k++) for (const o of k ? s.guards : s.people) { if (o.hp <= 0 || o.mode === 'in' || o.mode === 'gone' || abs(o.x - p.x) > 1900 || abs(o.y - p.y) > 1900) continue; const c = clamp(floor(o.y / CELL), 0, gh - 1) * gw + clamp(floor(o.x / CELL), 0, gw - 1), i = ents.push(o) - 1; if (i >= link.length) { const l = new Int32Array(link.length * 2); l.set(link); link = l; } if (head[c] < 0) used.push(c); link[i] = head[c]; head[c] = i; }
  }
  /* Turn aside for whoever is in the way. Everybody gives way to the same hand, so two who meet do pass. Sets `slow`. */
  let slow = 1; const NOSE = 36; // so far ahead of him the middle of his barrow is: from there he reckons what is in the way
  /* Would the barrow run into the player where it points now? */
  const shoves = (o, p) => { const c = cos(o.heading), n = sin(o.heading), dx = p.x - o.x, dy = p.y - o.y, f = dx * c + dy * n, l = dy * c - dx * n; return f > NOSE - 20 && f < NOSE + 20 + p.r + 8 && abs(l) < 13 + p.r + 2 && abs(p.z - o.z) < 30; };
  function bend(s, o, a) {
    const ca = cos(a), sa = sin(a), cx = floor(o.x / CELL), cy = floor(o.y / CELL), p = s.player, nose = o.carry === 'barrow' ? NOSE : 0; let t = 0; slow = 1; const up = aloft(o.x, o.y, o.z); if (o.stuck > 1 || (up && up.d)) return 0; // caught among people who stand he squeezes through, and on a stair nobody steps aside
    const meet = (x, y, r) => { const rx = x - o.x, ry = y - o.y, f = rx * ca + ry * sa, l = ry * ca - rx * sa, w = r + 15; if (f < -4 || f > 66 || abs(l) > w) return; const k = (1 - f / 70) * (1 - abs(l) / (w + 6)); t += (abs(l) < 4 ? 1 : -sign(l)) * k * 1.7; if (f < r + 14 && abs(l) < r + 4) slow = min(slow, 0.45); };
    const x0 = o.x, y0 = o.y; for (let j = max(0, cy - 1); j <= min(gh - 1, cy + 1); j++) for (let i = max(0, cx - 1); i <= min(gw - 1, cx + 1); i++) for (let n = head[j * gw + i]; n >= 0; n = link[n]) { const q = ents[n]; if (q === o || q.id === o.lead || q.lead === o.id) continue; const dx = q.x - o.x, dy = q.y - o.y, d = hypot(dx, dy); if (d < 17 && d > 0.01) { const k = (17 - d) * 0.25; o.x -= (dx / d) * k; o.y -= (dy / d) * k; } meet(q.x, q.y, 11); if (q.carry === 'barrow') meet(q.x + cos(q.heading) * 36, q.y + sin(q.heading) * 36, 20); }
    const far = hypot(o.x - x0, o.y - y0); if (far > 4) { o.x = x0 + ((o.x - x0) * 4) / far; o.y = y0 + ((o.y - y0) * 4) / far; } // squeezed between two he is shouldered aside, not flung
    if (nose && abs(p.x - o.x) < 160 && abs(p.y - o.y) < 160 && abs(p.z - o.z) < 50) { // he goes round him in time, and stands rather than push him along the street
      const rx = p.x - o.x, ry = p.y - o.y, f = rx * ca + ry * sa, l = ry * ca - rx * sa, w = p.r + 13 + 12; if (f > -4 && f < 150 && abs(l) < w) t += (abs(l) < 4 ? 1 : -sign(l)) * (1 - max(0, f - NOSE) / 130) * (1 - abs(l) / (w + 6)) * 2.2; if (shoves(o, p)) slow = 0;
    } else if (abs(p.x - o.x) < 80 && abs(p.y - o.y) < 80 && abs(p.z - o.z) < 50) meet(p.x, p.y, p.r + 6);
    return clamp(t, -1.15, 1.15);
  }
  /* One stride toward a point: the body turns, and it goes the way it faces. Returns the distance left. */
  function move(s, o, tx, ty, speed, dt) {
    const dx = tx - o.x, dy = ty - o.y, d = hypot(dx, dy); if (d < 3) { o.speed = 0; return d; } let a = atan2(dy, dx), v = speed; const close = dt < 0.02; if (close) { const k = o.stuck ? 0.25 : 1; a += bend(s, o, a) * min(1, d / 40) * k; v *= o.stuck ? 1 : slow; }
    const off = wrap(a - o.heading), k = (speed > 120 ? 9 : 6) * dt; o.heading = wrap(o.heading + clamp(off, -k, k)); v = min(v * max(0.08, cos(min(abs(off), 1.5))), d / dt); o.speed = min(o.speed + clamp(v - o.speed, -700 * dt, 420 * dt), d / dt); o.x += cos(o.heading) * o.speed * dt; o.y += sin(o.heading) * o.speed * dt; settle(s, o, close || o.plan === 'help'); return d;
  }
  /* How high it is there for somebody who only walks: over water that is the bridge or a jetty, not the bed under it. */
  const footing = (x, y, z) => { const g = geo.world.ground(x, y); return g < -20 ? geo.floorAt(x, y, max(8, z || 0)) : z === undefined ? g : geo.level(x, y, z); };
  function settle(s, o, close) { if (!close) { const l = o.path, t = l && l.l[l.i]; o.z = footing(o.x, o.y, max(o.z, (t && t[2]) || 0)); return; } const q = geo.push(o.x, o.y, o.r, o.z, o.tall); o.x = q.x; o.y = q.y; if (!(o.z > 1 || (s.frame + o.id) % 5 === 0)) return; const Q = o.z > 24 && aloft(o.px, o.py, o.pz), low = Q && (Q.d ? Q.f : Q.r.floor) - 2, down = (x, y) => { const f = geo.floorAt(x, y, o.z); return o.z - f > 24 && f < low; }, k = !Q || !down(o.x, o.y) ? null : [[o.x, o.py], [o.px, o.y], [o.px, o.py]].find((v) => !down(...v)); if (k) [o.x, o.y] = k; /* nobody walks or is shouldered over the open side of a stair: he slides along it. From a stall, a roof or a table upstairs he does step off */ o.z = geo.floorAt(o.x, o.y, o.z); }
  const face = (o, a, dt, k) => { const q = wrap(a - o.heading); o.heading = wrap(o.heading + clamp(q, -(k || 5) * dt, (k || 5) * dt)); };
  /* The room upstairs in which somebody at this height is, or the stair to it, or null. */
  const aloft = (x, y, z) => { const P = z > geo.STEP ? geo.indoors(x, y, z) : null; return P && P.r.floor >= geo.STEP ? P : null; };
  /* Along a found way to a point: 1 there, 0 going, -1 no way. z: how high the point is, or undefined for the street. He is only there on the same floor. */
  function go(s, o, x, y, speed, dt, near, z) {
    const d = hypot(x - o.x, y - o.y), A = d < 90 && aloft(o.x, o.y, o.z), B = d < 90 && aloft(x, y, z), flat = !A && !B, same = flat || (A && B && abs(z - o.z) < 60); if (d < near && same) { o.path = null; o.speed = 0; return 1; } if (d < 60 && (flat ? geo.room(o.x, o.y) === geo.room(x, y) : geo.walkable(o.x, o.y, x, y, o.z, z))) { move(s, o, x, y, speed, dt); return 0; }
    if (!o.path || o.path.x !== x || o.path.y !== y || o.path.z !== z) { let l = [z === undefined ? [x, y] : [x, y, z]]; if (!geo.walkable(o.x, o.y, x, y, o.z, z)) { if (s.routes <= 1) { o.speed = 0; return 0; } s.routes--; l = geo.route(o.x, o.y, x, y, 5000, o.z, z); if (!l) return -1; } o.path = { x, y, i: 0, l }; if (z !== undefined) o.path.z = z; }
    const q = o.path, f = q.i && q.l[q.i - 1]; if (f && q.l[q.i][2] > geo.STEP && !(f[2] > geo.STEP) && !(o.z > geo.STEP) && hypot(f[0] - o.x, f[1] - o.y) > 60) q.i--; /* he has missed the lowest step: back to it */ const t = q.l[q.i], left = move(s, o, t[0], t[1], speed, dt); if (left < 24) { if (q.i < q.l.length - 1) q.i++; else if (d > 90 || !same) return -1; else move(s, o, x, y, speed, dt); } return 0;
  }

  // ==== The streets, on foot ======================================================
  const drift = (s, E) => max(14, E.side - rnd(s) * min(E.w >= T.wide ? 24 : 9, E.side * 0.3));
  /* Put somebody back on the nearest street. `away`: the end further from there. */
  function onStreet(s, o, away) { const E = streetAt(plan(), o.x, o.y), l = lat(E, o.x, o.y); o.edge = E.i; o.to = away ? (hypot(E.ax - away[0], E.ay - away[1]) - hypot(o.x - E.ax, o.y - E.ay) * 0.6 > hypot(E.bx - away[0], E.by - away[1]) - hypot(o.x - E.bx, o.y - E.by) * 0.6 ? E.a : E.b) : rnd(s) < 0.5 ? E.a : E.b; o.off = (abs(l) > 12 ? sign(l) : rnd(s) < 0.5 ? 1 : -1) * drift(s, E); o.plan = 'street'; o.path = null; o.goal = null; o.back = null; }
  function corner(s, o, flee) {
    const P = plan(), l = P.of[o.to], p = s.player, was = o.edge; let n = -1;
    if (o.dest !== undefined && o.dest !== null && !flee) { if (o.to === o.dest) { atDest(s, o); if (o.plan !== 'street') return; } if (o.dest !== null && o.dest !== undefined) n = hop(P, o.dest)[o.to]; }
    if (n < 0) { let sum = 0; for (let pass = 0; pass < 2; pass++) { let r = pass ? rnd(s) * sum : 0; for (const i of l) { if (i === was && l.length > 1) continue; const E = P.edges[i], far = E.a === o.to ? [E.bx, E.by] : [E.ax, E.ay]; let v = E.busy * (o.job === 'watch' || o.carry === 'barrow' ? (E.w >= T.wide ? 1 : 0.02) : 1) * (s.evening && E.village ? 0.001 : 1); if (flee) { const d0 = hypot(o.x - o.from[0], o.y - o.from[1]), d1 = hypot(far[0] - o.from[0], far[1] - o.from[1]); v = d1 > d0 ? 1 + (d1 - d0) / 300 : 0.04; } else { if (s.town.wary[i] > s.time) v *= 0.05; else if (s.town.seen[i]) v *= o.train ? T.seen.pair : T.seen.alone; if (max(abs(far[0] - p.x), abs(far[1] - p.y)) > T.ring) v *= 0.2; } if (pass) { r -= v; if (r <= 0) { n = i; break; } } else sum += v; } } if (n < 0) n = was; }
    const E = P.edges[n], q = lat(E, o.x, o.y); o.edge = n; o.to = E.a === o.to ? E.b : E.a; o.off = (abs(q) < 10 ? (rnd(s) < 0.5 ? 1 : -1) : sign(q)) * drift(s, E); if (o.carry === 'barrow') o.off = sign(o.off) * max(20, E.side - 14);
  }
  function street(s, o, speed, dt, flee) {
    if (o.edge === undefined) onStreet(s, o, flee ? o.from : null); /* he was sitting or talking, and has torn loose from the wolf: he had no street of his own yet */
    const P = plan(), E = P.edges[o.edge], dir = o.to === E.b ? 1 : -1, t = (o.x - E.ax) * E.ux + (o.y - E.ay) * E.uy, left = dir > 0 ? E.L - t : t, l = lat(E, o.x, o.y);
    if (o.back || abs(l) > E.w / 2 + 45) { // off the street: find the way back to it first
      if (!o.back) { const u = clamp(t + dir * 60, 40, E.L - 40); o.back = [E.ax + E.ux * u + E.nx * o.off, E.ay + E.uy * u + E.ny * o.off]; }
      const r = go(s, o, o.back[0], o.back[1], speed, dt, 30); if (r) o.back = null; if (r < 0 && unseen(s, o.x, o.y)) { const u = clamp(t, 40, E.L - 40); o.x = E.ax + E.ux * u + E.nx * o.off; o.y = E.ay + E.uy * u + E.ny * o.off; } return;
    } if (o.path) o.path = null;
    if (left < 42) { corner(s, o, flee); return; } const u = clamp(t + dir * 105, 0, E.L), sway = o.job === 'drunk' ? sin(s.time * 0.9 + o.id) * 22 : 0, f = clamp(o.off + sway, -E.side, E.side); move(s, o, E.ax + E.ux * u + E.nx * f, E.ay + E.uy * u + E.ny * f, speed, dt);
  }
  /* Can the player not see this place? */
  const unseen = (s, x, y, z) => { const p = s.player, d = hypot(x - p.x, y - p.y); return d > 2300 || (d > T.fresh * 0.6 && !geo.sees(p.x, p.y, p.z + 62, x, y, (z || 0) + 46)); };
  /* May somebody stand here when a night or a day begins, or the player is suddenly somewhere else? Near a man, yes. A wolf begins his night alone: nobody close by, and nobody down the street who could see him where he stands. */
  const awayFrom = (s, x, y) => { const p = s.player, d = hypot(x - p.x, y - p.y); if (p.form !== 'wolf') return d > 65; return s.mode === 'day' ? d > 520 : d > T.alone[1] || (d > T.alone[0] && !geo.sees(p.x, p.y, p.z + 62, x, y, 62)); };
  const wary = (s, e) => s.town.wary[e] > s.time;
  /* Until dawn a street remembers. Whoever walks there alone goes on with the next one who is alone too, or looks for a door. */
  function together(s) {
    const G = s.town, l = s.people.filter((o) => o.mode === 'walk' && o.plan === 'street' && G.seen[o.edge] && !o.lead && !o.train && !o.wild && !o.inside && o.hp > 0 && /^(walker|porter|drunk)$/.test(o.job) && o.carry !== 'barrow').sort((a, b) => (a.job === 'walker' ? 0 : 1) - (b.job === 'walker' ? 0 : 1)); // the sober one leads
    for (const o of l) { if (o.lead || o.train) continue; const q = l.find((v) => v !== o && !v.lead && !v.train && v.edge === o.edge && hypot(v.x - o.x, v.y - o.y) < T.seen.join); if (q) { q.lead = o.id; q.rank = o.train = 1; q.plan = 'follow'; q.path = q.back = null; q.dest = null; } else if (G.mate !== o.id) o.trip = min(o.trip, T.seen.home); }
  }
  /* Out of a door in such a street nobody steps alone: somebody of the house comes along. */
  function second(s, o, d) {
    if (!s.town.seen[d.e] || o.job !== 'walker') return; const q = s.people.find((v) => v !== o && v.mode === 'in' && !v.wild && !v.inside && !(v.maim > 0) && v.hp > 0); if (!q) return; clean(q); become(s, q, '', { door: d.i, village: plan().edges[d.e].village }); outOf(s, q, d); Object.assign(q, { job: 'walker', fear: null, gen: 0, train: 0, carry: undefined, to: o.to, off: o.off, trip: o.trip }); s.town.out++;
  }
  const uneasy = (s, o) => { const e = o.plan === 'street' ? o.edge : o.plan === 'follow' && o.lead ? (s.people.find((q) => q.id === o.lead) || o).edge : -1; return !!s.town.seen[e]; };

  // ==== What people do ============================================================
  function clean(o) { o.plan = 'street'; o.post = o.dest = o.goal = o.door = null; o.lead = 0; o.path = null; o.talk = 0; o.act = 'walk'; o.gaze = 0; o.back = null; o.stay = 0; o.stuck = o.fell = 0; o.speed = 0; }
  function person(s) { const o = { id: s.next++, group: 'person', kind: TRADES[(rnd(s) * TRADES.length) | 0], look: (rnd(s) * 1e6) | 0, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, r: 10, tall: 66, heading: rnd(s) * 6, hp: K.hp, mode: 'in', t: 0, speed: 0, pacek: 0.8 + rnd(s) * 0.45, nerve: rnd(s), job: 'walker', carry: undefined, until: 0, trip: 0, knows: 0, gen: 0, from: null, fear: null }; clean(o); return o; }
  const mend = (o) => { if (o.maim || o.cut) o.hp = K.hp; if (o.cut) o.cut = o.ran = 0; if (o.maim || o.cries) o.maim = o.cries = o.call = o.marks = o.seen = o.aid = o.helps = o.alone = o.lost = 0; };
  /* Whoever steps into the picture is somebody else than the one who left it. `at`: {door}, {post}, {village} or {kin} says where he belongs. */
  const become = (s, o, job, at) => { o.id = s.next++; o.look = (rnd(s) * 1e6) | 0; o.kind = pick(s, KINDS[job] || TRADES); o.nerve = rnd(s); o.pacek = 0.8 + rnd(s) * 0.45; o.knows = 0; o.name = undefined; o.home = null; o.kin = []; mend(o); cast(s, o, at || {}); };
  const folkOf = (id) => { const F = plan().folk; return F ? F.at(id) : null; };
  /* Dead tonight or the night before, or brought in hurt: nobody meets him any more. */
  const lostTo = (s, id) => s.dead.some((q) => q.id === id) || s.town.hurt.includes(id) || (s.before || []).some((q) => q.id === id);
  /* May he be the one who steps out? Not if he is about already, or up on a cart. Whoever is only indoors can come out here as well. */
  const free = (s, id, o, indoors) => !lostTo(s, id) && !waits(s, id) && !(s.mode === 'day' && plan().bowls && plan().bowls.id === id) && !s.carts.some((c) => c.man === id && c.driver) && !s.people.some((q) => q !== o && q.id === id && !(indoors && q.mode === 'in' && !(q.maim > 0) && q.hp > 0));
  function wear(s, o, f) {
    const q = s.people.find((v) => v !== o && v.id === f.id); if (q) { q.id = s.next++; q.name = undefined; q.kin = []; q.home = q.door = null; q.knows = 0; } // the one indoors is somebody else from now on
    o.id = f.id; o.name = f.name; o.kind = f.kind; o.look = f.look; o.home = f.home; o.kin = f.kin; o.knows = s.town.knew.includes(f.id) ? 1e9 : 0;
  }
  /* Who that is: the one whose place it is, somebody of that house, of that family or of the village, and else anybody of that kind. The dice have been thrown, this only looks along a list. */
  function cast(s, o, at) {
    const P = plan(); if (!P.folk) return; const n = o.look, find = (l, own, ok) => { for (let i = 0; l && i < l.length; i++) { const id = l[(n + i) % l.length], f = folkOf(id); if (f && (!ok || ok(f)) && free(s, id, o, own)) { wear(s, o, f); return true; } } return false; };
    if (at.post && find(heirs(at.post), true)) return; if (at.kin && find(at.kin, false, (f) => f.trade !== 'gone')) return; if (at.door !== undefined && find(P.folk.of(at.door), false, (f) => !f.trade)) return;
    if (at.men && find(P.by.village, false, (f) => f.sex === 'm')) return; if (at.village && find(P.by.village, false)) return; find(P.by[o.kind], false) || find(P.by.town, false);
  }
  /* Whose place it is: a stall, the counter and the steps have one owner, work before a door is for those who live behind it. null: anybody's. */
  const heirs = (q) => { const F = plan().folk; if (!F) return null; const l = q.stall !== undefined ? [F.stalls[q.stall]] : q.job === 'keeper' ? [F.keeper] : q.job === 'preacher' ? [F.preacher] : q.door !== undefined ? F.of(q.door) : null; return l && l[0] !== 0 ? l : null; };
  const belongs = (o, q) => { const l = heirs(q); return l ? l.includes(o.id) : q.job !== 'beggar' || o.kind === 'beggar' || !plan().folk; };
  /* The people who were never found, and whom somebody could miss by now. */
  const missed = (s) => s.dead.filter((q) => q.found === null && q.who === 'person' && q.name && s.time - q.t > 45);
  const set = (o, x, y, z) => { o.x = o.px = x; o.y = o.py = y; o.z = o.pz = z === undefined ? footing(x, y) : z; o.sx = x; o.sy = y; o.st = 0; o.seat = null; };
  /* A street near the player, the busy ones more often. */
  const somewhere = (s) => { let v = rnd(s) * edgeSum, e = 0; while (e < edgeW.length - 1 && (v -= edgeW[e]) > 0) e++; return e; };
  /* Somebody whose man, wife or brother has not come home goes out to look: once a minute one of them, if their door is near. */
  function looks(s, o) {
    const G = s.town, P = plan(), p = s.player; if (!P.folk || !(G.search < s.time)) return false; for (const q of missed(s)) { const f = folkOf(q.id); if (!f) continue; for (const id of f.kin) { const k = folkOf(id); if (!k || k.home === null || G.out4[id] || !free(s, id, o, true)) continue; const d = P.doors[k.home], e = reach(d, p); if (e > 1900 || e < 200 || wary(s, d.e)) continue; clean(o); become(s, o, ''); wear(s, o, k); o.fear = null; o.gen = 0; outOf(s, o, d); o.job = 'walker'; o.train = 0; o.trip = 200; o.carry = s.mode === 'night' ? 'lantern' : undefined; G.out4[id] = q.id; G.search = s.time + 60; return true; } } return false;
  }
  /* Somebody new steps into the picture: at an empty place, or walking down a street, or out of a door. Never where you would see it happen. */
  function enter(s, o, first) {
    const P = plan(), G = s.town, p = s.player, day = s.mode === 'day'; clean(o); become(s, o, ''); o.carry = undefined; o.mode = 'walk'; o.fear = null; o.job = 'walker'; o.gen = 0; o.t = 0;
    const inn = []; if (!day) for (let i = 0; i < openN; i++) if (P.posts[openPosts[i]].room) inn.push(i); // after the curfew whoever is up sits in a room rather than in the street
    if (openN && (inn.length || rnd(s) < 0.62)) { const i = inn.length ? inn[(rnd(s) * inn.length) | 0] : (rnd(s) * openN) | 0, q = P.posts[openPosts[i]], d = hypot(q.x - p.x, q.y - p.y); if ((first ? awayFrom(s, q.x, q.y) : unseen(s, q.x, q.y)) && !wary(s, q.e) && manned(s, q, o)) { openPosts[i] = openPosts[--openN]; become(s, o, q.job, { post: q, village: !!q.room || P.edges[q.e].village }); set(o, q.x, q.y); take(s, o, q); arrive(s, o); o.stay *= 0.4 + rnd(s); if (q.job === 'docker') o.t = rnd(s) * 3; return true; } }
    if (G.mate && G.mates > 0) { const l = s.people.find((q) => q.id === G.mate); if (l && alive(l) && l.mode === 'walk' && l.plan === 'street' && (first || unseen(s, l.x, l.y))) { G.mates--; if (l.job === 'monk') o.kind = 'monk'; cast(s, o, l.job === 'monk' ? {} : { kin: l.kin }); o.lead = l.id; o.rank = ++l.train; o.plan = 'follow'; o.job = l.job; o.carry = l.job === 'monk' ? l.carry : undefined; const k = l.job === 'monk' ? 0 : 1, q = geo.push(l.x - cos(l.heading) * 32 * o.rank, l.y - sin(l.heading) * 32 * o.rank + k, o.r, 0, o.tall); set(o, q.x, q.y); o.heading = l.heading; return true; } G.mate = 0; G.mates = 0; }
    for (let n = 0; n < 4; n++) {
      const e = somewhere(s), E = P.edges[e], t = 40 + rnd(s) * (E.L - 80), side = rnd(s) < 0.5 ? 1 : -1, off = side * drift(s, E), x = E.ax + E.ux * t + E.nx * off, y = E.ay + E.uy * t + E.ny * off, d = max(abs(x - p.x), abs(y - p.y)); if (d > T.ring || wary(s, e)) continue; if (!(first ? awayFrom : unseen)(s, x, y)) continue;
      set(o, x, y); o.edge = e; o.off = off; o.to = rnd(s) < 0.5 ? E.a : E.b; o.heading = o.to === E.b ? E.h : E.h + PI; o.trip = between(s, 15, 100); if (E.village) cast(s, o, { village: true }); role(s, o, E, day); if (G.seen[e] && !G.mate && o.job === 'walker') { G.mate = o.id; G.mates = 1; } return true;
    }
    if (!first) for (let n = 0; n < 4; n++) { const e = somewhere(s), l = P.edges[e].doors; if (!l.length || wary(s, e)) continue; const d = l[(rnd(s) * l.length) | 0], q = reach(d, p); if (q > 1900 || q < 200) continue; cast(s, o, { door: d.i, village: P.edges[d.e].village }); outOf(s, o, d); role(s, o, P.edges[d.e], day); second(s, o, d); return true; }
    o.mode = 'in'; o.until = s.time + 1 + rnd(s) * 3; return false;
  }
  /* Is there anybody for this place tonight? */
  const manned = (s, q, o) => { const l = heirs(q); return !l || l.some((id) => { const f = folkOf(id); return f && free(s, id, o, true); }); };
  function outOf(s, o, d) { set(o, d.x, d.y); o.heading = d.out; o.mode = 'walk'; o.edge = d.e; const E = plan().edges[d.e]; o.to = rnd(s) < 0.5 ? E.a : E.b; o.off = d.k * drift(s, E); o.trip = between(s, 25, 110); o.plan = 'peek'; o.act = 'peek'; o.stay = 0.7 + rnd(s) * 1.4; o.t = 0; emit(s, 'door', { x: d.dx, y: d.dy, z: 40, h: d.h, open: true }); }
  /* What a walker is about. */
  function role(s, o, E, day) {
    const P = plan(), G = s.town, r = rnd(s), M = geo.world.spots.market, H = geo.world.spots.church, m = M ? hypot(o.x - M.x, o.y - M.y) : 1e9, h = H ? hypot(o.x - H.x, o.y - H.y) : 1e9; o.job = 'walker'; o.train = 0; const is = (job) => { become(s, o, job); o.job = job; };
    if (E.wild) { o.job = 'walker'; o.carry = r < 0.5 ? 'bundle' : undefined; return; }
    if (E.village) { o.job = 'walker'; o.carry = r < 0.5 ? pick(s, ['bundle', 'pail', 'staff', 'basket']) : undefined; return; } // no porters, merchants or monks out there
    if (day) {
      if (m < 1700 && r < 0.3 && P.stalls.length) { o.job = 'buyer'; o.left = 2 + ((rnd(s) * 4) | 0); o.carry = rnd(s) < 0.4 ? 'basket' : undefined; if (o.plan === 'street') nextStall(s, o); return; }
      if (r < 0.42 && P.landing.length) { is('porter'); const up = rnd(s) < 0.6; o.carry = up ? pick(s, ['sack', 'crate', 'barrel']) : null; o.dest = up ? P.market : pick(s, P.landing); return; }
      if (E.w >= T.wide && r < 0.5) { is('barrow'); o.carry = 'barrow'; o.off = sign(o.off) * (E.side - 14); return; }
      if (h < 2600 && r < 0.6) { is('monk'); o.dest = P.church; if (!G.mate) { G.mate = o.id; G.mates = 2 + ((rnd(s) * 3) | 0); } return; }
    } else { if (r < 0.2) { is('drunk'); o.pacek = 0.7; o.carry = 'mug'; return; } if (r < 0.34) { is(r < T.watch ? 'watch' : 'walker'); o.carry = 'lantern'; return; } if (r < 0.38 && h < 2600) { is('monk'); o.carry = 'candle'; o.dest = P.church; return; } if (r < 0.52) { o.carry = 'lantern'; return; } }
    if (r > 0.8 && !G.mate) { G.mate = o.id; G.mates = 1; } o.carry = rnd(s) < 0.35 ? pick(s, ['basket', 'bundle', 'staff', 'pail']) : undefined;
  }
  function take(s, o, q) { o.post = q.i; o.job = q.job; o.goal = q.via || [q.x, q.y]; o.then = 'post'; /* via may have a height: a place upstairs */ o.plan = 'go'; o.stay = q.stay ? between(s, q.stay[0], q.stay[1]) : 1e9; if (q.act === 'sweep') o.carry = 'broom'; else if (q.act === 'drink') o.carry = 'mug'; else if (q.job === 'docker') o.carry = null; else if (q.job !== 'talk' && q.job !== 'drunk') o.carry = undefined; }
  const hold = (o, act, stay, a) => { o.plan = 'hold'; o.act = act; o.stay = stay; o.t = 0; o.speed = 0; o.path = null; if (a !== undefined) o.face = a; };
  const walkTo = (o, x, y, then) => { o.goal = [x, y]; o.then = then; o.plan = 'go'; o.act = 'walk'; o.path = null; };
  function nextStall(s, o) { const P = plan(), p0 = o.at; let b = -1, bv = 1e9; for (let n = 0; n < 6; n++) { const i = (rnd(s) * P.stalls.length) | 0, q = P.stalls[i]; if (i === p0 || !q.front || !q.front.length) continue; const v = hypot(q.x - o.x, q.y - o.y) + rnd(s) * 300; if (v < bv) { bv = v; b = i; } } if (b < 0) { onStreet(s, o); return; } o.at = b; const f = pick(s, P.stalls[b].front); walkTo(o, f[0], f[1], 'buy'); }
  /* A porter or a monk has come to the end of the way. */
  function atDest(s, o) { const P = plan(); if (o.job === 'porter') { if (o.dest === P.market && o.carry && P.stalls.length) { const q = pick(s, P.stalls); if (q.front && q.front.length) { const f = pick(s, q.front); walkTo(o, f[0], f[1], 'unload'); return; } } o.dest = null; const E = P.edges[o.edge], Q = WW.LAND ? WW.LAND.QUAY : 0; if (Q && !o.carry && o.y > Q - 700) walkTo(o, clamp(o.x + (rnd(s) - 0.5) * 300, 300, geo.world.W - 300), Q - 60 - rnd(s) * 60, 'load'); else { o.dest = o.carry ? P.market : pick(s, P.landing); if (o.dest === o.to) o.dest = E.a === o.to ? E.b : E.a; } } else if (o.job === 'monk' && geo.world.spots.church) { const c = geo.world.spots.church; walkTo(o, c.x + (rnd(s) - 0.5) * 120, c.y + rnd(s) * 40, 'pray'); } else o.dest = null; }
  function arrive(s, o) {
    const P = plan(), q = o.post !== null ? P.posts[o.post] : null; o.path = null; o.speed = 0;
    if (o.then === 'post' && q) { if (q.room) o.carry = q.job === 'guest' ? 'mug' : null; if (q.via) { o.seat = q.via; o.z = o.pz = q.via.length > 2 ? q.via[2] : geo.world.ground(q.x, q.y); } else { o.x = q.x; o.y = q.y; } if (q.z) { o.z = o.pz = q.z; } hold(o, q.via ? 'walk' : q.act, o.stay, q.a); if (o.px !== undefined && hypot(o.px - o.x, o.py - o.y) > 60) { o.px = o.x; o.py = o.y; } } else if (o.then === 'in') goIn(s, o); else if (o.then === 'buy') { hold(o, 'buy', between(s, 3, 8), P.stalls[o.at].face); }
    else if (o.then === 'unload') { hold(o, 'work', 1.6, -PI / 2); } else if (o.then === 'load') hold(o, 'work', 1.6, PI / 2); else if (o.then === 'pray') hold(o, 'pray', between(s, 6, 16), -PI / 2); else if (o.then === 'mourn') { const b = bodies.find((c) => c.id === o.wake && !c.stash); if (b) hold(o, 'mourn', between(s, 9, 24), atan2(b.y - o.y, b.x - o.x)); else onStreet(s, o); } else if (o.then === 'dock') hold(o, 'work', between(s, 1, 2.2), o.carry ? -PI / 2 : PI / 2); else onStreet(s, o);
  }
  /* Done here: what next? */
  function done(s, o) {
    const P = plan(), q = o.post !== null ? P.posts[o.post] : null;
    if (q && q.job === 'docker') { const out = !o.carry; o.carry = out ? ['crate', 'sack', 'barrel'][q.i % 3] : null; const f = out ? q.to : [q.x, q.y]; walkTo(o, f[0], f[1], 'dock'); return; }
    if (q && q.door !== undefined) { const d = P.doors[q.door]; o.post = null; walkTo(o, d.x, d.y, 'in'); o.door = d.i; return; }
    if (o.then === 'buy') { if (--o.left > 0) { if (rnd(s) < 0.5) o.carry = 'basket'; nextStall(s, o); return; } o.job = 'walker'; } if (o.then === 'unload') { o.carry = null; if (rnd(s) < 0.5) { o.job = 'walker'; o.dest = null; } else o.dest = pick(s, P.landing); } if (o.then === 'load') { o.carry = pick(s, ['sack', 'crate', 'barrel']); o.dest = P.market; } if (o.then === 'pray') { o.mode = 'in'; o.t = 0; o.until = s.time + between(s, 10, 30); return; }
    const d = o.dest, j = o.job; o.post = null; o.talk = 0; o.act = 'walk'; onStreet(s, o); o.dest = d; if (!['porter', 'buyer', 'monk', 'drunk', 'watch'].includes(j)) o.job = 'walker'; o.trip = between(s, 20, 90); if (o.carry === 'broom' || (q && q.room)) o.carry = undefined; if (q && q.room) o.sated = s.time + 150; /* he goes home, not to the next table */
  }
  function goIn(s, o) { const d = o.door !== null && o.door !== undefined ? plan().doors[o.door] : null; o.mode = 'in'; o.t = 0; o.speed = 0; o.until = s.time + (o.fear ? between(s, 12, 30) : between(s, 6, 40)); if (o.cut && o.name) s.town.hurt.push(o.id); if (o.fear && d) shut(s, d.h, d.dx, d.dy); o.fear = null; o.act = 'walk'; o.carry = o.carry === 'barrow' ? null : o.carry; if (d) emit(s, 'door', { x: d.dx, y: d.dy, z: 40, h: d.h, open: false }); }

  function calm(s, o, dt, d) {
    const P = plan(), p = s.player, G = s.town; if (o.plan === 'round') { rounder(s, o, dt); return; } if (o.plan === 'owe') { owes(s, o, dt); return; } if (o.plan === 'bowls') { sets(s, o, dt); return; } if (o.plan === 'wash') { washes(s, o, dt, d); return; }
    if (o.plan === 'street') {
      o.act = 'walk'; o.trip -= dt; const E = P.edges[o.edge]; if (o.job === 'watch' && dt < 0.02 && rnd(s) < 0.0016) { hold(o, 'look', 2.5); return; } if (E.w >= T.wide && o.dest === null && dt < 0.02 && rnd(s) < 0.0006 && !s.carts.some((c) => hypot(c.x - o.x, c.y - o.y) < 420)) o.off = -o.off;
      if (o.job === 'watch') { const I = geo.world.spots.tavern, k = o.to === E.b ? 1 : -1; if (I && s.mode === 'night' && hypot(I.x - o.x, I.y - o.y) < T.inn && ((I.x - o.x) * E.ux + (I.y - o.y) * E.uy) * k > 0) { o.to = k > 0 ? E.a : E.b; o.off = -o.off; } } // like the men on their rounds he turns round before the tavern
      if (o.trip < 0 && !o.train && o.job !== 'watch' && o.carry !== 'barrow') { const t = (o.x - E.ax) * E.ux + (o.y - E.ay) * E.uy, dir = o.to === E.b ? 1 : -1; for (const q of E.doors) if (q.k === sign(o.off) && (q.t - t) * dir > 0 && (q.t - t) * dir < 70) { o.door = q.i; walkTo(o, q.x, q.y, 'in'); return; } }
      street(s, o, K.walk * o.pacek * (o.nervy > s.time ? 1.7 : s.town.seen[o.edge] ? T.seen.pace : o.carry === 'barrel' || o.carry === 'crate' ? 0.8 : o.job === 'monk' ? 0.75 : 1), dt); return;
    }
    if (o.plan === 'follow') { const l = s.people.find((q) => q.id === o.lead); if (!l || !alive(l) || l.mode !== 'walk' || l.plan === 'hold' || l.plan === 'peek') { if (l && alive(l) && l.plan === 'hold' && o.job === 'monk') { o.lead = 0; walkTo(o, l.x + (rnd(s) - 0.5) * 90, l.y + 10 + rnd(s) * 50, 'pray'); return; } o.lead = 0; onStreet(s, o); return; } const pair = o.job !== 'monk', a = l.heading, k = pair ? 4 : 31 * o.rank, b = pair ? -sign(l.off || 1) * 23 * (l.to === P.edges[l.edge].b ? 1 : -1) : 0, x = l.x - cos(a) * k - sin(a) * b, y = l.y - sin(a) * k + cos(a) * b, e = hypot(x - o.x, y - o.y); o.act = 'walk'; o.talk = pair && l.job === 'walker' && !s.town.seen[l.edge] ? (((s.time + o.id) / 3) | 0) % 2 + 1 : 0; if (pair) l.talk = o.talk ? 3 - o.talk : 0; if (e > 5) move(s, o, x + cos(a) * 14, y + sin(a) * 14, clamp(l.speed + (e - 14) * 1.5, 20, K.walk * 2.2), dt); else { o.speed = l.speed; face(o, a, dt); } if (e > 520) { o.lead = 0; onStreet(s, o); } return; }
    if (o.plan === 'peek') { o.speed = 0; if (o.t > o.stay) { o.plan = o.goal ? 'go' : 'street'; o.act = 'walk'; if (o.job === 'buyer') nextStall(s, o); } return; }
    if (o.plan === 'queue') { queue(s, o, dt); return; }
    if (o.plan === 'go') { o.act = 'walk'; const up = o.post !== null && o.then === 'post' && P.posts[o.post].z; if (up && hypot(o.goal[0] - o.x, o.goal[1] - o.y) < 74) { const e = hypot(o.goal[0] - o.x, o.goal[1] - o.y), k = min(1, 60 * dt / (e || 1)); o.x += (o.goal[0] - o.x) * k; o.y += (o.goal[1] - o.y) * k; o.z = min(up, o.z + 70 * dt); o.st = 0; o.speed = 40; face(o, PI / 2, dt); if (e < 3) arrive(s, o); return; } const r = go(s, o, o.goal[0], o.goal[1], K.walk * o.pacek, dt, o.then === 'in' ? 16 : 9, o.goal[2]); if (r > 0) arrive(s, o); else if (r < 0) { o.fails = (o.fails || 0) + 1; if (o.post !== null || o.fails > 2) { o.fails = 0; o.post = null; o.job = 'walker'; onStreet(s, o); } else if (o.job === 'buyer') nextStall(s, o); else onStreet(s, o); } return; }
    // Standing at something
    const q = o.post !== null ? P.posts[o.post] : null; o.speed = 0; if (q && q.via && o.then === 'post') { const e = hypot(q.x - o.x, q.y - o.y); if (e > 1) slip(o, q.x, q.y, 55, dt); o.act = e > 9 ? 'walk' : q.act; if (e > 9) return; } else if (q && o.then === 'post' && dt < 0.02) { const e = hypot(q.x - o.x, q.y - o.y); if (e > 14 && !cartNear(s, o)) { move(s, o, q.x, q.y, 40, dt); return; } }
    let a = o.face === undefined || o.face === null ? o.heading : o.face; if (o.act === 'look') a = o.heading + sin(o.t * 2) * 0.02; if (o.act === 'preach') a += sin(s.time * 0.5) * 0.5; if (o.act === 'sweep') a += sin(s.time * 0.3 + o.id) * 0.8; face(o, a, dt, 4);
    if (q && q.g !== undefined) { const n = (((s.time + q.g * 5.3) / 2.7) | 0) % q.of; o.talk = q.act === 'sleep' || (q.room && !(tables.get(q.g) > 1)) ? 0 : n === q.n ? 1 : 2; } else if (o.act === 'buy') { o.talk = ((o.t / 1.7) | 0) % 2 + 1; } else o.talk = o.act === 'preach' ? 1 : o.act === 'mourn' ? ((((o.t + o.id) / 2.6) | 0) % 4 ? 0 : 1) : 0;
    if (o.t > o.stay || (q && q.job === 'docker' && o.t > 1.4)) done(s, o);
  }
  /* A bench stands between a wall and a table: one gets on and off it from its end, past whatever is in the way. True when there. */
  function slip(o, x, y, v, dt) { const dx = x - o.x, dy = y - o.y, e = hypot(dx, dy), k = e > 0.01 ? min(1, (v * dt) / e) : 1; o.x += dx * k; o.y += dy * k; o.speed = e > 3 ? v : 0; if (e > 9) face(o, atan2(dy, dx), dt, 9); return k >= 1; }
  /* Up from there, unless he only sits, or dares not move. True while he does. */
  function rise(o, dt) { const run = o.mode === 'flee'; if (run ? WW.wary ? WW.wary.still(o) || o.fear === 'towed' : o.fear === 'cower' || o.fear === 'freeze' || o.fear === 'throw' : o.mode !== 'walk' || o.plan === 'hold' || o.up) return false; const [x, y] = o.seat; if (hypot(x - o.x, y - o.y) > 130) { o.seat = null; return false; } o.act = run ? 'run' : 'walk'; o.st = 0; if (slip(o, x, y, run ? K.run : K.walk, dt)) o.seat = null; return true; }
  /* The queue at the well: the first draws water and leaves with it, and everybody steps up. */
  function queue(s, o, dt) {
    const P = plan(), l = s.town.well, i = l.indexOf(o.id); if (i < 0 || !P.well) { onStreet(s, o); return; } const q = P.well.line[min(i, P.well.line.length - 1)], e = hypot(q[0] - o.x, q[1] - o.y); o.act = 'wait'; if (e > 5) { const r = go(s, o, q[0], q[1], K.walk * o.pacek, dt, 4); o.act = 'walk'; o.t = 0; if (r < 0) { l.splice(i, 1); onStreet(s, o); } return; }
    o.speed = 0; const n = i ? P.well.line[i - 1] : [P.well.x, P.well.y]; face(o, atan2(n[1] - o.y, n[0] - o.x), dt, 4); if (i) { o.t = 0; o.talk = i % 2 ? 2 : (s.time / 4 + i) % 2 < 1 ? 1 : 2; return; } o.act = 'draw'; o.talk = 0; if (o.t > 6) { l.shift(); o.carry = 'pail'; o.job = 'walker'; onStreet(s, o); o.trip = between(s, 10, 40); }
  }
  /* Out of the way of a cart that is coming. True while stepping aside. */
  function cartNear(s, o) { for (const c of s.carts) if (abs(c.hx - o.x) < 420 && abs(c.hy - o.y) < 420 && inWay(c, o, 60 + c.v * 1.6, 41)) return true; return false; }
  const inWay = (c, o, ahead, wide) => { const ca = cos(c.ha), sa = sin(c.ha), dx = o.x - c.hx, dy = o.y - c.hy, f = dx * ca + dy * sa, l = dy * ca - dx * sa; way = l; return f > -150 && f < ahead + 34 && abs(l) < wide; }; let way = 0;
  function aside(s, o, dt) { for (const c of s.carts) { if (abs(c.hx - o.x) > 460 || abs(c.hy - o.y) > 460 || c.v < 8 && (c.wait < 1 || o.stuck > 1) /* or each waits for the other */ || !inWay(c, o, 60 + c.v * 1.6, 41)) continue; const k = way > 0 || (way === 0 && o.id % 2) ? 1 : -1, a = c.ha + (k * PI) / 2, v = c.v > 120 ? K.run : K.walk * 1.7; const x = o.x + cos(a) * v * dt, y = o.y + sin(a) * v * dt, q = geo.push(x, y, o.r, o.z, o.tall), gain = hypot(q.x - o.x, q.y - o.y); o.x = q.x; o.y = q.y; o.speed = v; face(o, a, dt, 9); if (gain < v * dt * 0.2) o.speed = 0; return true; } return false; }

  const LOW = ['cower', 'backs', 'pleads', 'sobs']; // on the ground: nobody steps out of the way of a cart like that
  function human(s, o, dt) {
    o.t += dt; if (o.seat && (o.held || o.air || o.dragged || o.maim > 0 || o.mode === 'down')) o.seat = null; if (o.mode === 'dead' || o.mode === 'gone' || o.mode === 'in' || (o.held && !o.dragged) || o.air) return; const p = s.player, d = hypot(p.x - o.x, p.y - o.y), close = dt < 0.02;
    if (o.dragged) { o.mode = o.act = 'down'; o.t = o.speed = 0; if (!(s.lead && s.lead.id === o.id && o.spoke > s.time)) call(s, o, true, WW.wary && WW.wary.sound(o) ? DRAGGED : HURT.drag); return; } if (o.maim > 0) { crawl(s, o, dt, d); return; }
    if (o.mode === 'down') { o.speed = 0; o.act = 'down'; o.stagger = 0; if (o.freed && o.t > 0.4) { fright(s, o, 0, p.x, p.y); if (o.mode !== 'down') { o.stay = 0; return; } o.freed = 0; } /* let go: he does not get up first, he crawls. Whoever is never frightened gets up as ever */ if (o.t > 1.8) { o.mode = 'walk'; o.act = 'walk'; if (o.fell || o.cut) { o.fell = 0; o.mode = 'flee'; o.act = 'run'; o.t = 0; } else if (o.bumped) { o.bumped = false; o.plan = 'street'; onStreet(s, o); } else fright(s, o, 0, p.x, p.y); } return; }
    if (close && rammed(s, o, d)) return; if (o.stagger > 0) { o.stagger -= dt; o.speed = 0; if (o.stagger <= 0) { o.mode = 'walk'; fright(s, o, 0, p.x, p.y); } return; }
    if (o.seat && rise(o, dt)) return; if (o.plan === 'help' && o.mode === 'walk') { help(s, o, dt); return; }
    if (!o.wash) { if ((s.frame + o.id) % 5 === 0 && close) perceive(s, o, d); else if (!close && s.noises.length) hear(s, o); }
    if (o.cut && o.mode !== 'flee') { o.mode = 'flee'; o.fear = 'run'; } // torn: whatever threw him down or stopped him, he only wants away
    if (o.mode === 'startle') { startle(s, o, dt); return; } if (close && !LOW.includes(o.act) && o.plan !== 'bear' && aside(s, o, dt)) return; if (o.mode === 'flee') { flee(s, o, dt, d); unstick(s, o, dt); return; }
    if (o.plan === 'bear' || o.plan === 'shroud') { bear(s, o, dt); return; }
    if (s.talk && (s.talk.id === o.id || s.town.party === o.id)) { attend(s, o, dt); return; } if (WW.aloud && WW.aloud.heeds(s, o, dt)) return; if (o.peer && o.peer[2]) { if (s.time - o.peer[1] < 0.25) { o.speed = 0; o.st = 0; glance(s, o, dt, d, p); return; } o.peer[2] = 0; if (o.act === 'look') o.act = 'walk'; } /* he has seen something and stands still for it */ if (close) glance(s, o, dt, d, p); calm(s, o, dt, d); if (o.talk && o.act !== 'buy' && hushed(o)) o.talk = 0; if (o.plan === 'street' || o.plan === 'go') unstick(s, o, dt); else if (!['round', 'bowls', 'wash'].includes(o.plan)) o.st = 0; // those look after it themselves: jam()
  }
  /* A wolf at full speed goes through people, and they go down on both sides of it. */
  function rammed(s, o, d) {
    const p = s.player; if (p.form !== 'wolf' || !p.ground || p.speed < T.ram || d > o.r + p.r + 5 || abs(p.z - o.z) > 30 || o.act === 'down') return false; const c = cos(p.heading), n = sin(p.heading), f = (o.x - p.x) * c + (o.y - p.y) * n, l = (o.y - p.y) * c - (o.x - p.x) * n; if (f < -2) return false;
    const k = l > 0 || (l === 0 && o.id % 2) ? 1 : -1, v = min(p.speed, 560); o.fell = 0; o.mode = 'down'; o.t = 0; o.act = 'down'; o.speed = 0; o.stagger = 0; o.path = null; o.kx = c * v * 0.4 - n * k * v * 0.42; o.ky = n * v * 0.4 + c * k * v * 0.42; spill(s, o); emit(s, 'bump', { x: o.x, y: o.y, z: 40 }); return true;
  }
  /* Heads turn after a man who runs, and he is told off if he shoves. */
  function glance(s, o, dt, d, p) {
    let g = 0; if (o.eye > s.time) g = clamp(wrap(atan2(o.ey - o.y, o.ex - o.x) - o.heading), -1.2, 1.2); else if (d < 330 && p.speed > 160 && abs(p.z - o.z) < 60) { const a = wrap(atan2(p.y - o.y, p.x - o.x) - o.heading); if (abs(a) < 2.2) g = clamp(a, -1.2, 1.2); if (d < 200 && o.plan === 'hold' && luck(s) < 0.0012) tell(s, o, fresh(s, STARE)); } if (!g && uneasy(s, o)) { const u = (s.time + (o.id % 97) * 0.37) % 4.6; g = u < 1.1 ? 1.2 : u > 2.3 && u < 3.4 ? -1.2 : 0; } o.gaze = (o.gaze || 0) + (g - (o.gaze || 0)) * min(1, dt * 7);
    const k = o.r + p.r + 1; if (d < k && d > 0.1 && abs(p.z - o.z) < 40 && !o.seat && !(o.past > s.time)) { if (p.form !== 'man') { const m = min(3.2, k - d), q = geo.push(o.x + ((o.x - p.x) / d) * m, o.y + ((o.y - p.y) / d) * m, o.r, o.z, o.tall); o.x = q.x; o.y = q.y; } /* the man: meets() */ if (p.speed > 60 && !(o.sore > s.time)) { o.sore = s.time + 4; if (luck(s) < 0.6) tell(s, o, fresh(s, SHOVED)); if (p.speed > 190 && rnd(s) < 0.5) { spill(s, o); emit(s, 'bump', { x: o.x, y: o.y, z: 40 }); } } }
  }
  /* As a man he stands in nobody. Whoever he walks into gives way as fast as he comes. Where a wall, a table or a bench leaves them no room he is held instead, as by a post, and when he goes on pressing they step aside. Done when everybody has had his step, whatever they are at.
   * o.leans: for how long he has pressed; o.room [x, y, until]: where they step to, and stay a moment. The wolf goes through a crowd as he likes: glance(), yields(), rammed().
   * l and modes: whom he meets, and in which modes. The watch by day comes from guards.js: whoever is at his post stands like one who sits, but steps aside when pressed, and guards.js sends him back. */
  function meets(s, l = s.people, modes = ['walk', 'startle', 'flee']) {
    const p = s.player, N = T.meet, c = s.talk; if (p.form !== 'man' || !p.ground || p.hp <= 0) return;
    for (const o of l) {
      if ((c && (c.id === o.id || c.with === o.id)) /* they talk, and stand still for it */ || abs(o.x - p.x) > 90 || abs(o.y - p.y) > 90 || abs(o.z - p.z) >= 40 || o.hp <= 0 || !modes.includes(o.mode) || o.held || o.air || o.dragged || o.maim > 0) continue;
      if (o.room) { if (o.room[2] < s.time || o.mode === 'startle' || o.mode === 'flee' || o.seat) o.room = null; else { o.x = o.px; o.y = o.py; const there = slip(o, o.room[0], o.room[1], N.pace, DT), q = geo.push(o.x, o.y, o.r, o.z, o.tall); o.x = q.x; o.y = q.y; o.act = there ? 'wait' : 'walk'; if (there) { o.speed = 0; face(o, atan2(p.y - o.y, p.x - o.x), DT, 6); } } }
      const k = o.r + p.r + 1, d = hypot(o.x - p.x, o.y - p.y); if (d >= k || o.past > s.time) { if (d > k + 4) o.leans = 0; continue; }
      let ux = (o.x - p.x) / d, uy = (o.y - p.y) / d, gave = 0; if (d < 0.1) [ux, uy] = freeSide(o, p, k); // one in the other: to a side that is free
      if (!o.seat && (o.mode !== 'post' || d < k - 6)) { const m = min(max(3.2, p.speed * DT + 0.4), k - d), x = o.x, y = o.y, q = geo.push(x + ux * m, y + uy * m, o.r, o.z, o.tall); if (geo.floorAt(q.x, q.y, o.z) > o.z - geo.STEP) { o.x = q.x; o.y = q.y; } /* nobody is pushed off a stair */ else q.x = x, q.y = y; gave = ((q.x - x) * ux + (q.y - y) * uy) / m; }
      const e = k - hypot(o.x - p.x, o.y - p.y), into = p.vx * ux + p.vy * uy; if (e < 0.1) { o.leans = 0; continue; }
      const b = min(into > 2 ? 4.5 : N.ease, e), q = geo.push(p.x - ux * b, p.y - uy * b, p.r, p.z, C.man.tall); if (geo.floorAt(q.x, q.y, p.z) > p.z - geo.STEP) { p.x = q.x; p.y = q.y; } if (into <= 2) continue; // he only stands there: he is moved no faster than one makes room
      const v = p.speed; p.vx -= ux * into; p.vy -= uy * into; p.speed = min(v, max(60, hypot(p.vx, p.vy))); o.leans = gave > 0.6 ? 0 : (o.leans || 0) + DT; if (o.leans > N.press) { o.leans = 0; if (!o.seat) o.room = letBy(s, o, p, ux, uy); if (!o.room && caught(p, o, k)) o.past = s.time + 1; }
    }
  }
  /* Two in one spot: the first way in which there is room for the one, or for the other on the far side. */
  function freeSide(o, p, k) { for (const [q, m] of [[o, 1], [p, -1]]) for (let i = 0; i < 16; i++) { const a = o.heading + PI / 2 + i * PI / 8, c = cos(a), n = sin(a); if (!(q === o && o.seat) && geo.clear(q.x + c * m * k, q.y + n * m * k, q.r, q.z, 60)) return [c, n]; } return [cos(o.heading), sin(o.heading)]; }
  /* Where they step to when he wants past: out of his line, there is room, and nothing in between. */
  function letBy(s, o, p, ux, uy) {
    let b = null, best = 6; for (let i = 0; i < 16; i++) { const c = cos(i * PI / 8), n = sin(i * PI / 8), f = c * ux + n * uy, l = abs(c * uy - n * ux); if (f < -0.1) continue;
      for (let r = 12; r <= 60; r += 8) { const x = o.x + c * r, y = o.y + n * r; if (!geo.clear(x, y, o.r - 1, o.z, o.tall) || abs(geo.floorAt(x, y, o.z) - o.z) > geo.STEP) break; const v = min(l * r, 24) - r * 0.15; if (r > 15 && v > best) { best = v; b = [x, y, s.time + T.meet.stay]; } } } return b;
  }
  /* He has no way out but through this one. */
  const caught = (p, o, k) => { for (let i = 0; i < 8; i++) { const x = p.x + cos(i * PI / 4) * 30, y = p.y + sin(i * PI / 4) * 30; if (hypot(x - o.x, y - o.y) > k && geo.clear(x, y, p.r, p.z, 60)) return false; } return true; };
  /* Nobody stays caught on a corner. */
  function unstick(s, o, dt) { o.st = (o.st || 0) + dt; if (o.st < 1) return; const m = hypot(o.x - (o.sx || 0), o.y - (o.sy || 0)); o.st = 0; o.sx = o.x; o.sy = o.y; if (m > 20 || o.mode === 'startle' || o.plan === 'hold' || (WW.wary ? WW.wary.still(o) : o.fear === 'throw' || o.fear === 'cower' || o.fear === 'freeze')) { o.stuck = 0; return; } if (m > 9 && !o.stuck) return; o.stuck = (o.stuck || 0) + 1; o.path = null; if (o.stuck === 2 && o.plan === 'street') o.off = -o.off; if (o.stuck === 3) { if (o.mode === 'flee' && o.door !== null) { o.door = null; o.seek = 4; } /* something stands before that door: another one */ const E = plan().edges[o.edge]; if (o.plan === 'street' && E) o.to = o.to === E.a ? E.b : E.a; else { if (o.post !== null) o.job = 'walker'; o.post = null; o.door = null; onStreet(s, o); } } if (o.stuck >= 5 && pry(o)) return; if (o.stuck >= 5) { const E = streetAt(plan(), o.x, o.y), t = clamp((o.x - E.ax) * E.ux + (o.y - E.ay) * E.uy, 50, E.L - 50), f = clamp(lat(E, o.x, o.y), -E.side + 6, E.side - 6), x = E.ax + E.ux * t + E.nx * f, y = E.ay + E.uy * t + E.ny * f, k = min(1, 24 / (hypot(x - o.x, y - o.y) || 1)); o.x += (x - o.x) * k; o.y += (y - o.y) * k; if (o.plan !== 'street') onStreet(s, o); } }

  /* Caught among tables: a pace toward the nearest door, whatever is in the way, but never through a wall. False if he is in no room. */
  function pry(o) { const R = geo.room(o.x, o.y, o.z, 16); if (!R) return false; let b = null, bd = 1e9; for (const q of R.doors) { const e = hypot(q.x - o.x, q.y - o.y); if (e < bd && !q.window) { bd = e; b = q; } } const m = bd > 50 ? -30 : b.way ? 26 : 50 /* no further than the landing */, x = b.x + cos(b.a) * m, y = b.y + sin(b.a) * m, k = min(1, 24 / (hypot(x - o.x, y - o.y) || 1)); o.x += (x - o.x) * k; o.y += (y - o.y) * k; return true; }

  // ==== Fear ======================================================================
  const beast = (p) => p.form === 'wolf' || p.state === 'change';
  /* Whoever saw him change knows that face for the rest of the night, also when he comes out of a door again. */
  const knew = (s, o) => { o.knows = 1e9; if (o.name && !s.town.knew.includes(o.id)) s.town.knew.push(o.id); };
  /* Away from the lamps, and as long as he does not run, he is only half seen: then they stop and look, and are not sure yet. Is he gone before that is over, they go on. o.peer: [since when, when last, 1: he stands still for it]. */
  function peers(s, o, d) {
    const p = s.player, q = T.peer; if (s.mode === 'day' || !WW.wary || o.mode !== 'walk' || o.knows > s.time || d < q.near || p.state === 'change' || p.attack || p.eat || p.hold || p.drag) return false; const runs = WW.running(p), lit = WW.wary.plain(s) > q.dim, stalks = WW.wary.stalks(s); if (!stalks && (runs || lit)) return false;
    if (!o.peer || s.time - o.peer[1] > q.rest) o.peer = [s.time, 0, 0]; o.peer[1] = s.time; if (o.act === 'walk') { o.peer[2] = 1; o.act = 'look'; } const age = s.time - o.peer[0]; if (age > (runs ? q.fast : lit ? q.lit : p.crouch > 0.5 ? q.long[0] : q.long[1])) { if (!stalks || d < q.sure || age > q.most || o.job === 'watch') return false; shies(s, o, d); return true; } o.ex = p.x; o.ey = p.y; o.eye = s.time + 1; return true;
  }
  /* He has seen something, and does not want to know what it was: he turns round and hurries home, calls nobody, and warns no street. Only when it comes close to him on the way does he see the wolf (perceive). */
  function shies(s, o, d) { o.mode = 'flee'; o.fear = 'hurry'; o.act = 'run'; o.gen = 3; o.shied = 1; o.from = [s.player.x, s.player.y]; o.t = o.speed = o.talk = o.gaze = o.seek = o.stones = o.lead = o.train = o.plead = o.tells = 0; o.did = o.pulls = o.goes = o.tripped = 0; o.clumsy = o.corpse = o.noway = o.shock = false; o.door = o.path = null; o.yell = s.time + 9; onStreet(s, o, o.from); emit(s, 'shy', { x: o.x, y: o.y, z: 60, id: o.id }); if (d < T.talk.hear && s.said.length < 5) tell(s, o, fresh(s, SHIES)); }
  function perceive(s, o, d) {
    const p = s.player, day = s.mode === 'day'; let far = (day ? T.see.day : T.see.night * (WW.wary ? WW.wary.plain(s) : 1)) * (p.crouch > 0.5 ? 0.6 : 1) * (p.z - o.z > 110 ? 0.6 : 1) * WW.shade(p); if (o.shied && o.mode === 'flee' && o.fear === 'hurry') { if (!beast(p) || d > T.peer.sure || !sight(s, o, far, 1.25)) return; o.mode = 'walk'; }
    if ((beast(p) || o.knows > s.time) && d < far && !(o.act === 'sleep' && d > 60) && o.mode !== 'startle' && (o.mode !== 'flee' || o.gen > 0) && sight(s, o, far, o.mode === 'flee' ? 2.4 : 1.25)) { if (peers(s, o, d)) return; if (p.state === 'change') knew(s, o); if (!o.gen && beast(p)) s.town.saw[o.id] = geo.placeName(p.x, p.y); fright(s, o, 0, p.x, p.y); return; }
    if (s.noises.length) hear(s, o); if (o.mode !== 'walk') return;
    for (const c of bodies) if (!c.wept && !c.stash && !c.sheet && abs(c.x - o.x) < 210 && abs(c.y - o.y) < 210 && c.t > 1.5 && abs(wrap(atan2(c.y - o.y, c.x - o.x) - o.heading)) < 1.2 && geo.sees(o.x, o.y, o.z + 62, c.x, c.y, (c.z || 0) + 16)) { c.wept = true; o.lies = c.id; o.torn = c.eaten > T.lain.eaten; s.town.lay[o.id] = geo.placeName(c.x, c.y); fright(s, o, 1, c.x, c.y); o.shock = true; WW.foundDead(s, c, o); return; }
    for (const c of hurts) if (c.mode === 'crawl' && o.saw !== c.id && abs(c.x - o.x) < 300 && abs(c.y - o.y) < 300 && abs(wrap(atan2(c.y - o.y, c.x - o.x) - o.heading)) < 1.25 && geo.sees(o.x, o.y, o.z + 62, c.x, c.y, c.z + 20)) { o.saw = c.id; if (c.aid || (c.seen = (c.seen || 0) + 1) > 4) { turnTo(s, o, c); o.nervy = s.time + 10; continue; } fright(s, o, 1, c.x, c.y); o.shock = c.seen > 1 ? 3 : 2; return; } // the first few cry out or run for the watch, the others look and hurry on
  }
  function hear(s, o) {
    for (const n of s.noises) { if (n.by === o.id || abs(n.x - o.x) > n.r || abs(n.y - o.y) > n.r) continue; const e = hypot(n.x - o.x, n.y - o.y); if (e > n.r || o.mode === 'startle') continue;
      if (n.gen === 9) continue; if (n.kind === 'scream') { if (o.mode !== 'flee' && rnd(s) < [0.9, 0.85, 0.6, 0.35][min(3, n.gen || 1)]) fright(s, o, min(3, n.gen || 1), n.x, n.y); } else if (o.mode === 'flee' || o.act === 'sleep') continue; else if (n.kind === 'howl') { if (rnd(s) < (e < 500 ? 0.8 : 0.3)) fright(s, o, e < 500 ? 1 : 2, n.x, n.y); else turnTo(s, o, n); } else if (n.kind !== 'step' || e < 120) turnTo(s, o, n); }
  }
  const turnTo = (s, o, n) => { o.ex = n.x; o.ey = n.y; o.eye = s.time + 1.5; };
  /* gen: 0 saw it, 1 heard one who saw it, and so on. The further from the source, the milder. */
  function fright(s, o, gen, x, y) {
    if (o.hp <= 0 || o.mode === 'in' || o.maim || o.his || o.wash || (o.mark && WW.marks)) return; if (o.mode === 'flee') { if (gen < o.gen) { o.gen = gen; o.from = [x, y]; if (o.fear === 'hurry') { o.fear = 'run'; o.door = null; } } return; }
    const w = s.town.well, i = w.indexOf(o.id); if (i >= 0) w.splice(i, 1); o.from = [x, y]; o.spied = [x, y]; /* where he saw it: from here on o.from goes with the wolf */ o.gen = gen; o.shied = 0; o.mode = 'startle'; o.act = 'gasp'; o.t = 0; o.path = null; o.speed = 0; o.talk = 0; o.gaze = 0; o.stay = (gen ? 0.35 : 0.2) + rnd(s) * (o.job === 'drunk' ? 1.9 : 0.75); if (gen === 0 || rnd(s) < 0.4) spill(s, o); if (gen === 0) emit(s, 'gasp', { x: o.x, y: o.y, z: 60, id: o.id }); if (o.job === 'drunk' && gen === 0 && luck(s) < 0.6) tell(s, o, fresh(s, DRUNK_SEES));
  }
  function spill(s, o) { if (!o.carry || o.carry === 'staff') return; if (o.carry === 'bier' || o.carry === 'sheet') { o.carry = undefined; return; } const b = o.carry === 'barrow'; s.litter.push({ kind: o.carry, x: o.x + cos(o.heading) * (b ? 36 : 16), y: o.y + sin(o.heading) * (b ? 36 : 16), z: o.z, a: o.heading, t: 45 }); if (s.litter.length > 40) s.litter.shift(); emit(s, 'spill', { x: o.x, y: o.y, z: 20, kind: o.carry }); o.carry = null; }
  /* Closed shutters all round, and nobody comes this way for a while. */
  function shut(s, h, x, y) { const S = s.town.shut; if (!(S[h] > s.time)) emit(s, 'shut', { x, y, z: 60, h }); S[h] = s.time + (s.mode === 'day' ? 25 : 40) + rnd(s) * 20; }
  function alarm(s, x, y) { const P = plan(), E = streetAt(P, x, y); s.town.seen[E.i] = 1; for (const n of [E.a, E.b]) for (const i of P.of[n]) if (P.edges[i].name === E.name) s.town.seen[i] = 1; s.town.wary[E.i] = max(s.town.wary[E.i] || 0, s.time + (s.mode === 'day' ? T.wary.day : T.wary.night)); let n = 0; for (const d of E.doors) if (n < 5 && hypot(d.x - x, d.y - y) < 420 && !(s.town.shut[d.h] > s.time) && rnd(s) < 0.45) { shut(s, d.h, d.dx, d.dy); n++; } }
  /* What he shouts, by what he has seen: the man change, the man again whom he saw change, a body, the wolf; or only the others run. */
  const dread = (s, o) => { const p = s.player; return o.knows > s.time && p.state === 'change' ? CHANGED : o.corpse ? (o.torn ? TORN.find : BODY) : o.fear === 'cower' ? PLEAD : o.gen ? HEARD.concat(FEAR) : o.knows > s.time && p.form !== 'wolf' ? KNOWN : o.fear === 'fetch' ? FETCH : o.fear === 'freeze' || o.fear === 'throw' ? SEEN : SEEN.concat(FEAR); };
  function cry(s, o, text) { const day = s.mode === 'day'; if (text || s.said.length < 5) tell(s, o, text || fresh(s, dread(s, o))); /* more words than that nobody can read */ s.town.loud = [s.time, o.x, o.y]; noise(s, o.x, o.y, (day ? 560 : 480) * (o.gen ? 0.65 : 1), 'scream', o.id); s.noises[s.noises.length - 1].gen = o.gen + 1; emit(s, 'scream', { x: o.x, y: o.y, z: 60, id: o.id }); }
  /* Without a name the lines that need one are left out. */
  const known = (l, who) => (who ? l : l.filter((q) => (typeof q === 'string' ? !q.includes('&') : !q.some((v) => v.includes('&')))));
  /* The last thing that happened, for people to talk about. A death is worth more than a sight of it. */
  function news(s, k, x, y, who) { const N = s.town.news; const grave = (q) => q === 'dead' || q === 'torn'; if (N && grave(N.k) && !grave(k) && s.time - N.t < 90) return; s.town.news = { k, at: geo.placeName(x, y), t: s.time, who: who || '' }; }
  const told = (s) => { const N = s.town.news, l = fresh(s, known(NEWS[N.k], N.who)); return put(l, N.at, N.who); }, put = (l, at, who) => l.replace('$', at).replace('&', who).replace(/(^|[.!?] )([a-z])/g, (m, a, b) => a + b.toUpperCase());
  function startle(s, o, dt) {
    o.speed = 0; face(o, atan2(o.from[1] - o.y, o.from[0] - o.x), dt, 10); if (o.t < o.stay) return; const p = s.player, day = s.mode === 'day', d = hypot(p.x - o.x, p.y - o.y), n = o.nerve; o.t = 0; o.mode = 'flee'; o.act = 'run'; o.door = null; o.seek = 0; o.stones = 0; o.clumsy = rnd(s) < 0.12; o.lead = 0; o.train = 0; o.did = o.pulls = o.goes = o.tripped = 0; const sad = o.shock > 1 || (o.gen < 2 && hurts.some((c) => abs(c.x - o.x) < 320 && abs(c.y - o.y) < 320)); o.noway = false; o.tells = o.shock > 1 ? o.shock - 1 : 0; // somebody lies there hurt: 1 the first who saw him
    o.corpse = o.shock === true; o.plead = 0; o.yell = s.time + 2; const shout = rnd(s) < (o.corpse && o.torn ? 1 /* nobody finds that and keeps quiet */ : (sad ? 0.85 : [0.6, 0.3, 0.12, 0][o.gen]) * WW.knack(s, 'voice', C.instincts.voice.shout, 1)) && !(o.gen === 0 && !sad && o.cried > s.time); if (shout && o.gen === 0 && WW.wary) o.cried = s.time + WW.wary.A.once; /* he stays in the street longer than he used to, and is not to bring the watch twice for it */ if (o.gen === 0) { alarm(s, p.x, p.y); news(s, 'wolf', p.x, p.y); } else if (o.shock) { alarm(s, o.from[0], o.from[1]); const c = o.tells ? null : s.dead.find((q) => q.id === o.lies); news(s, o.tells ? 'hurt' : c && c.eaten > T.lain.eaten ? 'torn' : 'dead', o.from[0], o.from[1], c && c.name); }
    o.fear = sad && n < 0.4 ? 'freeze' : o.gen === 0 && n > (day ? 0.84 : 0.91) && d > 110 && o.job !== 'monk' ? 'throw' : o.gen <= 1 && (n > 0.7 || o.shock) && callGuard(s, o) ? 'fetch' : n < 0.13 || (o.job === 'seller' && n < 0.4) ? 'cower' : o.gen >= 2 && rnd(s) < 0.65 ? 'hurry' : 'run';
    if (shout) { o.plead = 1; cry(s, o, s.said.length > 4 ? '' : o.tells ? HURT.see[o.id % 4] : o.gen || o.corpse ? '' : p.hold || p.drag ? fresh(s, VICTIM.witness) : odd(o, 7) < 0.4 ? fresh(s, VICTIM.seen) : ''); if (o.tells) s.noises[s.noises.length - 1].gen = o.tells > 1 ? 9 : 3; } // only the first of them sets others running: no wolf is there
    if (o.job === 'watch' && o.gen < 2) { cry(s, o, o.tells ? HURT.see[o.id % 4] : fresh(s, o.corpse ? (o.torn ? TORN.find : BODY) : WATCH_SEES)); noise(s, o.x, o.y, 800, 'shout', o.id); }
    o.shock = false; onStreet(s, o, o.from); if (o.fear === 'cower') o.act = 'cower'; if (o.fear === 'fetch') { o.dest = o.gnode; }
  }
  function callGuard(s, o) { let b = null, bd = 2400; for (const g of s.guards) { if (g.hp <= 0 || g.mode === 'chase' || g.mode === 'attack' || g.mode === 'gone') continue; const d = hypot(g.x - o.x, g.y - o.y); if (d < bd && d > 200 && hypot(g.x - s.player.x, g.y - s.player.y) > 250) { bd = d; b = g; } } if (!b) return false; o.guard = b.id; o.gnode = nodeAt(geo.world.streets, b); return true; }
  /* A door that can be reached in a straight line and does not lie past the wolf. `any`: if there is none, the nearest will do; 2: and there is no wolf to think of. */
  function shelter(s, o, any) {
    const P = plan(), cx = floor(o.x / 400), cy = floor(o.y / 400), f = o.from; let b1 = null, v1 = 1e9, b2 = null, v2 = 1e9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const l = P.cells.get(cx + i + ',' + (cy + j)); if (l) for (const d of l) { const dx = d.x - o.x, dy = d.y - o.y, e = hypot(dx, dy); if (e > (any ? 1000 : 850)) continue; const k = clamp(((f[0] - o.x) * dx + (f[1] - o.y) * dy) / (e * e || 1), 0, 1); if (any !== 2 && e > 40 && hypot(o.x + dx * k - f[0], o.y + dy * k - f[1]) < 110) continue; const v = any === 2 ? e : e - 0.6 * hypot(d.x - f[0], d.y - f[1]); if (v < v1) { v2 = v1; b2 = b1; v1 = v; b1 = d; } else if (v < v2) { v2 = v; b2 = d; } } }
    for (const d of [b1, b2]) if (d && geo.walkable(o.x, o.y, d.x + cos(d.out) * 14, d.y + sin(d.out) * 14, o.z)) return d; return any ? b1 : null;
  }
  /* The first claw caught him running and he kept his feet (o.cut, when that was: fight.js). He thinks of no door at first, only of away, and runs slower and slower. Then his strength is gone: he goes down and is one of the maimed, at the end of his own blood. */
  function torn(s, o) {
    if (!o.ran) { o.ran = 1; o.fear = 'run'; o.act = 'run'; o.t = o.lead = o.train = 0; o.clumsy = false; o.door = o.dest = o.guard = null; o.seek = T.cut.door; o.from = [s.player.x, s.player.y]; onStreet(s, o, o.from); }
    if (s.time - o.cut < T.cut.falls[0] + odd(o, 3) * T.cut.falls[1]) return false; o.maim = o.hp = 1; o.cut = o.ran = 0; o.mode = o.act = 'down'; o.t = o.speed = 0; o.door = o.path = null; s.stains.push({ x: o.x, y: o.y, z: o.z, r: 9, t: 60 }); emit(s, 'down', { x: o.x, y: o.y, z: o.z, id: o.id, who: 'person' }); return true;
  }
  const GIVE = { move, face, tell, fresh, goIn };
  function flee(s, o, dt, d) {
    const p = s.player, v = K.run * o.pacek * (o.cut ? lerp(T.cut.slow[0], T.cut.slow[1], min(1, (s.time - o.cut) / T.cut.falls[0])) : 1), scary = beast(p) || o.knows > s.time; if (scary && d < 700 && (s.frame + o.id) % 12 === 0) o.from = [p.x, p.y]; if (o.cut && torn(s, o)) return; if (WW.wary && WW.wary.feel(s, o, dt, d, scary, GIVE)) return; // what fear makes of him
    if (o.fear === 'cower') { o.speed = 0; o.act = 'cower'; if (!o.plead && o.t > 1.5) { o.plead = 1; if (d < T.talk.hear && s.said.length < 5) tell(s, o, odd(o, 3) < 0.4 ? PRAYS[0] : fresh(s, PLEAD)); } else if (o.plead > 0 && o.plead < 4 && odd(o, 3) < 0.4 && o.t > 1.5 + 3.4 * o.plead) { if (d < T.talk.hear && s.said.length < 5) tell(s, o, PRAYS[o.plead]); o.plead++; } if ((o.t > 5 + o.nerve * 20 && d > 160) || o.t > 14 || !scary && o.t > 3) { o.fear = 'run'; o.act = 'run'; o.t = 0; } return; }
    if (o.fear === 'freeze') { o.speed = 0; o.act = o.did & 4 ? 'stiff' : 'gasp'; face(o, atan2(o.from[1] - o.y, o.from[0] - o.x), dt, 6); if (o.t > 2 + o.nerve * 6 || (scary && d < 130)) { o.fear = 'run'; o.act = 'run'; o.t = 0; } return; } // cannot look away
    if (WW.wary && scary && dt < 0.02 && o.fear !== 'stand' && WW.wary.comes(s, o, d)) { o.fear = 'stand'; o.t = o.alone = o.blows = 0; o.swing = undefined; o.door = o.path = null; if (!o.carry) o.carry = 'staff'; tell(s, o, fresh(s, DARES)); } // a strong man takes heart: somebody is in those jaws
    if (o.fear === 'stand') { if (o.t > 0.1) face(o, atan2(p.y - o.y, p.x - o.x), dt, 7); if (WW.wary.stand(s, o, dt, d, (v) => move(s, o, p.x, p.y, v, dt))) return; o.fear = 'run'; o.act = 'run'; o.t = 0; onStreet(s, o, [p.x, p.y]); return; }
    if (o.fear === 'throw') { throwing(s, o, dt, d, p, scary); return; }
    const U = aloft(o.x, o.y, o.z), R = U ? U.r : geo.room(o.x, o.y, o.z, 10); if (R) { leave(s, o, R, o.fear === 'hurry' ? K.walk * 2 * o.pacek : v, dt, scary, U && U.d); return; } o.exit = null;
    if (o.fear === 'fetch') { const g = s.guards.find((q) => q.id === o.guard); o.act = 'run'; if (!g || g.hp <= 0 || o.t > 40) { o.fear = 'run'; o.dest = null; return; } const e = hypot(g.x - o.x, g.y - o.y); if (e < 230) { const one = !o.tells && !o.corpse && !!WW.wary && WW.wary.stalks(s), f = one && o.spied || o.from; tell(s, o, put(o.tells ? 'Somebody’s hurt! $!' : fresh(s, o.corpse ? TOLD.dead : TOLD.wolf), geo.placeName(f[0], f[1])), 3); const far = min(1500, hypot(g.x - f[0], g.y - f[1]) + 60); if (one) WW.goSee(s, g, f[0], f[1]); /* he tells this one man where he saw it, and nobody knows where the wolf is now */ else for (const k of ['shout', 'scream']) { noise(s, f[0], f[1], far, k, o.id); s.noises[s.noises.length - 1].gen = 9; } emit(s, 'fetched', { x: o.x, y: o.y, z: 60, id: g.id }); o.dest = null; o.fear = 'hurry'; o.t = 4; return; } if (s.time > o.yell) { o.yell = s.time + 6; if (d < T.talk.call && s.said.length < 5) tell(s, o, fresh(s, FETCH)); } if (o.tells && o.t > 10 && !o.noway) { if (!o.goal || hypot(o.goal[0] - g.x, o.goal[1] - g.y) > 120) o.goal = [g.x, g.y]; if (go(s, o, o.goal[0], o.goal[1], v, dt, 60) < 0) o.noway = true; return; } // the streets do not lead to him
      if (o.edge === undefined || o.plan !== 'street') onStreet(s, o); const E = plan().edges[o.edge]; if (o.to !== o.dest && hypot(g.x - o.x, g.y - o.y) < 500 && geo.walkable(o.x, o.y, g.x, g.y)) move(s, o, g.x, g.y, v, dt); else { if (o.to === o.dest && hop(plan(), o.dest)[o.to] < 0 && (o.dest === E.a || o.dest === E.b)) o.dest = nodeAt(geo.world.streets, g) === o.dest ? (E.a === o.dest ? E.b : E.a) : nodeAt(geo.world.streets, g); street(s, o, v, dt); } return; }
    // Run or hurry: to a door, or away round a corner
    const u = o.fear === 'hurry' ? K.walk * 2 * o.pacek : v; o.act = 'run'; if (o.door === null) { o.seek -= dt; if (o.seek <= 0) { o.seek = 0.7 + rnd(s) * 0.6; const q = shelter(s, o); if (q) { o.door = q.i; o.path = null; } } }
    if (o.door !== null) { const q = plan().doors[o.door], r = go(s, o, q.x, q.y, u, dt, 17); if (r > 0) { if (WW.wary && WW.wary.barred(s, o, q, scary, s.town.shut[q.h] > s.time)) return; goIn(s, o); return; } if (r < 0) { o.door = null; onStreet(s, o, o.from); } } else street(s, o, u, dt, true);
    if (o.clumsy && d < 420 && o.t > 1.2) { o.clumsy = false; o.fell = 1; /* over his own feet: he gets up and runs on, and has seen no more than before */ o.mode = 'down'; o.t = 0.4; o.act = 'down'; o.speed = 0; emit(s, 'bump', { x: o.x, y: o.y, z: 10 }); return; }
    if (!o.cut && (o.t > 30 || (o.t > 7 && d > 750 && o.door === null) || (o.t > 4 && !scary && o.gen > 0))) settleDown(s, o);
  }
  const cowers = (o) => { o.fear = o.act = 'cower'; o.t = 0; o.plead = 0; o.exit = null; };
  /* Out of a room, by the door the wolf is not at, and from upstairs down to the foot of the stair. If it is nearer to every one of them, or below him on the stair, he keeps to his corner and hopes. Nobody jumps out of a window. */
  function leave(s, o, R, v, dt, scary, stair) {
    const w = s.player, seen = beast(w) && geo.room(w.x, w.y, w.z, 40) === R, f = seen ? [w.x, w.y] : o.from; scary = scary || seen; const far = (q) => hypot(q.x - o.x, q.y - o.y) - (scary ? hypot(q.x - f[0], q.y - f[1]) : 0); o.act = 'run'; const below = (q) => beast(w) && q.way && w.z < o.z - 8 && (hypot(w.x - q.way[0][0], w.y - q.way[0][1]) < 90 || (aloft(w.x, w.y, w.z) || {}).d === q); /* the wolf stands on his only way down, or at its foot */ if (stair) { o.exit = stair; if (below(stair)) { cowers(o); return; } } else if (!o.exit || (s.frame + o.id) % 30 === 0) { let b = null; for (const q of R.doors) if (!q.window && (!b || far(q) < far(b))) b = q; if (!o.exit || far(b) < far(o.exit) - 60) o.exit = b; if (below(o.exit)) { cowers(o); return; } if (scary && far(o.exit) > 40 && geo.room(f[0], f[1], R.floor + 5, 40) === R) { cowers(o); return; } }
    const q = o.exit, [x, y] = q.way ? q.way[0] : [q.x + cos(q.a) * 60, q.y + sin(q.a) * 60]; if (go(s, o, x, y, v, dt, 18)) { o.exit = null; o.path = null; } if (o.t > 30 || (o.t > 4 && !scary && o.gen > 0)) settleDown(s, o);
  }
  function settleDown(s, o) { o.mode = 'walk'; o.fear = null; o.act = 'walk'; o.t = 0; o.gen = 0; o.door = null; o.nervy = s.time + 12; o.trip = 3 + rnd(s) * 10; if (['seller', 'preacher', 'beggar', 'docker', 'door', 'talk', 'listener', 'guest', 'keeper'].includes(o.job)) o.job = 'walker'; o.post = null; o.dest = null; onStreet(s, o); }
  /* The brave ones. A stone does little, but it hurts and everybody sees where you are. */
  function throwing(s, o, dt, d, p, scary) {
    o.speed = 0; if (!scary || d > 620 || o.stones > 4 || o.t > 16 || d < 120 || s.people.some((q) => q.his && hypot(q.x - p.x, q.y - p.y) < T.his.stones)) { o.fear = 'run'; o.act = 'run'; o.t = 0; return; } face(o, atan2(p.y - o.y, p.x - o.x), dt, 7); if (o.act !== 'throw') { o.act = 'aim'; if (d > 430) { move(s, o, p.x, p.y, K.walk * 2, dt); return; } if (o.t > 0.9) { if (geo.sees(o.x, o.y, o.z + 58, p.x, p.y, p.z + 40)) { o.act = 'throw'; o.t = 0; } else { o.t = 0; o.stones += 1.5; } } return; }
    if (o.t < 0.32 || o.threw) { if (o.t > 0.6) { o.act = 'aim'; o.t = -rnd(s) * 0.8; o.threw = false; } return; } o.threw = true; o.stones++; const a = atan2(p.y + p.vy * 0.25 - o.y, p.x + p.vx * 0.25 - o.x) + (rnd(s) - 0.5) * 0.16, t = d / T.stone.v, h = 60; s.stones.push({ x: o.x + cos(a) * 14, y: o.y + sin(a) * 14, z: o.z + h, px: o.x, py: o.y, pz: o.z + h, vx: cos(a) * T.stone.v, vy: sin(a) * T.stone.v, vz: (p.z + 40 - o.z - h) / t + 350 * t, t: 1.6, by: o.id }); emit(s, 'stone', { x: o.x, y: o.y, z: 60, id: o.id }); if (o.stones === 1) tell(s, o, fresh(s, STONES));
  }
  function stones(s) { const p = s.player; for (const b of s.stones) { b.px = b.x; b.py = b.y; b.pz = b.z; b.t -= DT; b.vz -= 700 * DT; const x = b.x + b.vx * DT, y = b.y + b.vy * DT, z = b.z + b.vz * DT; if (hypot(p.x - x, p.y - y) < p.r + 7 && z > p.z && z < p.z + p.tall) { WW.hurtPlayer(s, T.stone.hurt, { x: b.x, y: b.y, name: 'a stone' }, { push: 50, small: 0.2 }); b.t = 0; } else if (z <= geo.world.ground(x, y) || geo.ray(b.x, b.y, b.z, x, y, z) < 1) { b.t = 0; emit(s, 'clack', { x, y, z: max(0, z) }); } b.x = x; b.y = y; b.z = z; } s.stones = s.stones.filter((b) => b.t > 0); }

  // ==== Hurt, and left alive ======================================================
  /* Whoever was clawed and lives (maim) does not get up again: he crawls away from the wolf, stops to look back and to get his breath, and calls until his voice goes.
   * o.act is 'crawl', 'lie' or 'hauled' (a friend, o.aid, has him under the arms and goes backwards, o.act 'haul'), o.gaze where he looks. A `dragged` one is the wolf's: moves.js moves him.
   * Dice are left alone where a number out of the id will do. */
  const hurts = [], odd = (o, n) => (o.id * 0.618 + n * 0.37) % 1, H = T.hurt;
  /* The way out from in front of a cart that is coming, or null. Whoever runs crosses before one that stands and waits. */
  const beside = (s, o, runs) => { const c = o.z < 40 && s.carts.find((q) => (q.v >= 8 || (!runs && q.wait >= 1)) && abs(q.hx - o.x) < 420 && abs(q.hy - o.y) < 420 && inWay(q, o, 60 + q.v * 1.6, 41)); return c ? c.ha + (way > 0 || (way === 0 && o.id % 2) ? PI : -PI) / 2 : null; };
  function crawl(s, o, dt, d) {
    const p = s.player; o.stagger = 0; o.speed = 0; o.talk = 0;
    if (o.mode !== 'crawl') { if (o.mode !== 'down') { o.mode = 'down'; o.t = 0; } o.act = 'down'; if (o.t < 1) return; spill(s, o); clean(o); o.mode = 'crawl'; o.bumped = false; o.carry = o.fear = o.way = null; o.job = 'walker'; o.from = [p.x, p.y]; o.t = o.seek = o.aid = 0; o.call = o.call || 0; }
    if (p.state === 'change' && !(o.knows > s.time) && sight(s, o, 500, PI)) knew(s, o); const scary = beast(p) || o.knows > s.time, near = scary && d < H.safe; if (scary && d < 700 && (s.frame + o.id) % 12 === 0) o.from = [p.x, p.y]; call(s, o, near, near ? HURT.near : HURT.alone);
    if (o.aid) { const h = s.people.find((q) => q.id === o.aid); if (!h || h.hp <= 0 || h.mode !== 'walk' || h.plan !== 'help' || h.lead !== o.id) alone(s, o); else if (h.then === 'haul') { o.act = 'hauled'; o.gaze = 0; o.speed = h.speed; return; } }
    // A stretch, a look back, a rest; with the wolf over him hardly a rest. Out of its sight, or with a friend coming, he lies still, unless a cart wants to go where he lies
    const L = 5 + odd(o, 1) * 2, u = o.t % L, stop = d < 150 ? 0.9 : 2.2, out = beside(s, o); let g = 0; o.act = 'lie';
    if (out !== null || (near && !o.aid && u < L - stop)) {
      o.seek -= dt; if (o.seek <= 0) { o.seek = 0.5; o.way = past(o, out !== null ? out : atan2(o.y - o.from[1], o.x - o.from[0])); }
      if (o.way !== null) { const off = abs(wrap(o.way - o.heading)), v = H.crawl * (1 + 0.5 * sin(o.t * 5)) * max(0, cos(min(off, 1.5))); face(o, o.way, dt, 1.8); o.act = 'crawl'; o.speed = v; o.x += cos(o.heading) * v * dt; o.y += sin(o.heading) * v * dt; settle(s, o, true); o.smear = (o.smear || 0) + v * dt; if (o.smear > 42 && (o.marks || 0) < 5) { o.smear = 0; o.marks = (o.marks || 0) + 1; s.stains.push({ x: o.x, y: o.y, z: o.z, r: 7 - o.marks, t: 45 }); } }
    } else if (u < L - stop + 1.1) { const a = o.aid ? s.people.find((q) => q.id === o.aid) : null; g = clamp(wrap((a ? atan2(a.y - o.y, a.x - o.x) : atan2(o.from[1] - o.y, o.from[0] - o.x)) - o.heading), -1.3, 1.3); }
    o.gaze = (o.gaze || 0) + (g - (o.gaze || 0)) * min(1, dt * 5);
  }
  /* The way he takes: straight from the wolf, bent no more than it must be round what stands there, on the side he chose before. null: nowhere to go. */
  const flat = (o, x, y) => { const w = geo.world.water(x, y), z = geo.floorAt(x, y, o.z); return abs(z - o.z) < 40 && (w === null || w === undefined || w < z) && geo.clear(x, y, o.r - 0.5, o.z, o.tall); }; // the bridge and the jetties are dry
  function past(o, a) { const k0 = o.side || (o.id % 2 ? 1 : -1); for (let k = 0; k < 7; k++) for (const e of k ? [k0, -k0] : [0]) { const b = a + e * k * 0.36, c = cos(b), n = sin(b); if (flat(o, o.x + c * 16, o.y + n * 16) && flat(o, o.x + c * 36, o.y + n * 36)) { if (e) o.side = e; return b; } } return null; }
  const word = (s, o, l) => { if (s.said.length < 5) say(s, o, l); }; // more than that nobody can read
  /* He calls. With the wolf there it frightens whoever hears it, later it only brings the watch; and every time it carries less far. */
  const DRAGGED = HURT.drag.concat(VICTIM.drag);
  function call(s, o, near, l) { if (s.time < o.call || o.cries > H.voice) return; const n = (o.cries = (o.cries || 0) + 1), r = (near ? 360 : 290) * (1 - n / (H.voice + 1)); s.town.loud = [s.time, o.x, o.y]; o.call = s.time + (near ? 3.2 : 6) + odd(o, n) * 2.6 + n * 0.3; word(s, o, l[(o.id + n) % l.length]); if (r < 20) return; noise(s, o.x, o.y, r, 'scream', o.id); s.noises[s.noises.length - 1].gen = near ? 2 : 9; emit(s, near && n % 3 === 1 ? 'scream' : 'gasp', { x: o.x, y: o.y, z: 12, id: o.id }); }
  /* Is the wolf far enough from here, or busy enough (a meal or somebody in its jaws, not a claw in the air), for somebody to come out? `there`: for somebody who is there already. */
  const quiet = (s, x, y, there) => { const p = s.player; return !beast(p) || p.hidden || hypot(p.x - x, p.y - y, p.z) > (p.eat || p.hold || (p.attack && p.attack.chomp) || p.drag ? H.busy : there ? H.leave : H.come); };
  /* His friend is dead, hurt or gone. The next one takes longer to dare it, and the one after that much longer. */
  const alone = (s, v) => { v.aid = 0; v.alone = s.time + H.next * (v.helps || 1) ** 2; };
  /* Brought in, for the rest of the night. The wood has nobody to bring him in: there he gets home by himself. */
  function indoors(s, v) { if (v.name && !v.wild) s.town.hurt.push(v.id); v.mode = 'in'; v.act = 'walk'; v.t = v.speed = v.aid = v.lost = 0; v.door = v.path = null; v.until = s.time + 90; if (v.wild) { mend(v); set(v, v.home[0], v.home[1]); v.mode = 'stand'; } }
  const dark = (s, x, y, z) => { const p = s.player, d = hypot(x - p.x, y - p.y); return d > 2300 || (d > T.fresh * 0.6 && !geo.sees(p.x, p.y, p.z + 62, x, y, z + 20)); };
  /* One friend for each, and one of them in half a second: somebody who is near, or out of the nearest door. Nobody comes up on a roof. Whoever lies where you have not seen him for a while has been fetched. */
  function friends(s) {
    const p = s.player, sound = (o) => !o.wild && !apart1(o) && !o.inside && !o.maim && o.hp > 0 && !o.held && !o.air && !o.dragged && !(o.knows > s.time); let sent = false; for (const v of hurts) {
      if (v.mode !== 'crawl' || v.aid || v.held || v.dragged) { v.lost = 0; continue; } v.lost = dark(s, v.x, v.y, v.z) && (!v.wild || dark(s, v.home[0], v.home[1], v.z)) ? (v.lost || 0) + 0.5 : 0; if (v.lost > H.gone * (v.wild ? 3 : 1)) { indoors(s, v); continue; }
      if (sent || v.wild || v.t < 4 || s.time < (v.alone || 0) || v.z - max(geo.world.ground(v.x, v.y), -20) > 45 || reach(v, p) > T.ring || !quiet(s, v.x, v.y)) continue; v.alone = s.time + 3; if (beast(p)) v.from = [p.x, p.y]; const d = shelter(s, v, beast(p) && !p.hidden ? 1 : 2); if (!d || !quiet(s, d.x, d.y, true)) continue; let b = null, bd = H.look;
      for (const o of s.people) { if (!sound(o) || !(o.mode === 'walk' && !['help', 'bear', 'shroud'].includes(o.plan) && o.job !== 'drunk' && o.job !== 'beggar' && o.carry !== 'barrow' || o.mode === 'flee' && (o.fear === 'freeze' || o.fear === 'cower')) || abs(o.z - v.z) > 30) continue; const e = hypot(o.x - v.x, o.y - v.y); if (e < bd) { bd = e; b = o; } }
      if (b) spill(s, b); else { if (reach(d, p) < 90) continue; b = s.people.find((o) => o.mode === 'in' && o.door === d.i && sound(o)) || s.people.find((o) => o.mode === 'in' && sound(o)); if (!b) { b = person(s); s.people.push(b); } if (b.door !== d.i) become(s, b, '', { door: d.i, village: plan().edges[d.e].village }); outOf(s, b, d); }
      clean(b); b.mode = 'walk'; b.act = 'run'; b.fear = b.carry = null; b.job = 'walker'; b.t = b.fails = b.st = b.round = 0; b.plan = 'help'; b.then = 'reach'; b.lead = v.id; b.door = d.i; v.aid = b.id; v.helps = (v.helps || 0) + 1; sent = true; word(s, b, HURT.come[b.id % 3]);
    }
  }
  /* Along the way to a point, and round a cart or whatever else was not there when the way was found: first on one side, then on the other. */
  function round(s, o, x, y, v, dt, near, off) {
    if (off !== null) { let b = past(o, off); if (b === null || abs(wrap(b - off)) > 1.1) { const c = past(o, off + PI); if (c !== null && abs(wrap(c - off - PI)) < 1.1) b = c; } /* a wall on this side: across to the other */ o.path = null; o.st = 0; o.sx = o.x; o.sy = o.y; if (b !== null) { move(s, o, o.x + cos(b) * 60, o.y + sin(b) * 60, v, dt); return 0; } } // a cart first
    o.st = (o.st || 0) + dt; if (o.st > 0.6) { if (hypot(o.x - o.sx, o.y - o.sy) < v * 0.12) { o.round = s.time + 260 / v; o.side = -(o.side || 1); } o.st = 0; o.sx = o.x; o.sy = o.y; } if (!(o.round > s.time)) { const r = go(s, o, x, y, v, dt, near); const e = hypot(x - o.x, y - o.y); if (r < 0 && e < (geo.free(x, y) ? 200 : 600)) { o.round = s.time + 0.5 + e / v; return 0; } return r; } // the last bit, into a gap or out over the water, where no way leads
    const b = past(o, atan2(y - o.y, x - o.x)); o.path = null; if (b !== null) { o.stuck = 2; move(s, o, o.x + cos(b) * 60, o.y + sin(b) * 60, v, dt); o.stuck = 0; } return hypot(x - o.x, y - o.y) < near ? 1 : 0;
  }
  /* He runs there, takes hold, and goes backwards to the door with the other's shoulders against his knees. When the wolf comes he lets go and runs. */
  function help(s, o, dt) {
    const p = s.player, v = hurts.find((q) => q.id === o.lead), q = plan().doors[o.door], mine = v && v.aid === o.id, ok = mine && v.hp > 0 && v.mode === 'crawl' && !v.held && !v.dragged, calm = quiet(s, o.x, o.y, true);
    if (!ok || !calm || !q || o.fails > 2 || o.t > (o.then === 'haul' ? 40 : 20)) { if (mine) alone(s, v); o.lead = 0; o.then = null; onStreet(s, o, [p.x, p.y]); if (!calm || (beast(p) && !p.hidden && hypot(p.x - o.x, p.y - o.y) < 700)) { fright(s, o, 0, p.x, p.y); o.stay = 0.12; if (ok) word(s, o, HURT.left[o.id % 3]); } else o.nervy = s.time + 12; return; }
    const dx = v.x - o.x, dy = v.y - o.y, e = hypot(dx, dy);
    if (o.then === 'reach') { if (e < 27 && abs(v.z - o.z) > 45) { o.fails = 3; return; } if (e < 27) { o.then = 'lift'; o.act = 'lift'; o.t = o.speed = 0; o.path = null; word(s, o, HURT.lift[o.id % 3]); return; } if (!o.goal || hypot(o.goal[0] - v.x, o.goal[1] - v.y) > 20) o.goal = [v.x, v.y]; if (round(s, o, o.goal[0], o.goal[1], K.run * 0.85, dt, 20, beside(s, o, true)) < 0) o.fails++; return; }
    if (o.then === 'lift') { face(o, atan2(dy, dx), dt, 6); if (o.t > 0.9) { o.then = 'haul'; o.t = 0; o.trek = atan2(q.y - o.y, q.x - o.x); for (const n of s.people) if (n.mode === 'walk' && n.plan === 'hold' && !n.wild && hypot(n.x - q.x, n.y - q.y) < 60) settleDown(s, n); } return; } // whoever sits by that door makes room
    if (s.time > (o.yell || 0)) { o.yell = s.time + 5; if (o.t > 1.5) word(s, o, fresh(s, HURT.haul)); } o.act = 'haul'; const a0 = o.heading; o.heading = o.trek; o.stuck = hypot(q.x - o.x, q.y - o.y) < 70 ? 2 : 0; /* past whoever stands frozen at the door */ const off = beside(s, o, true), r = round(s, o, q.x, q.y, e > 60 ? 4 : H.haul, dt, 17, off === null ? beside(s, v, true) : off); o.stuck = 0; o.trek = o.heading; o.heading = a0; face(o, atan2(dy, dx), dt, 4); if (r < 0) o.fails++; // o.trek is where he goes, his face stays with the other
    if (e > 28) { let a = atan2(-dy, -dx), m = e - 28; if (e > 36) { const b = past(v, a); if (b !== null) a = b; m = min(m, 80 * dt); } const w = geo.push(v.x + cos(a) * m, v.y + sin(a) * m, v.r, v.z, v.tall); v.x = w.x; v.y = w.y; v.z = geo.floorAt(v.x, v.y, v.z); } face(v, atan2(-dy, -dx), dt, 3);
    /* A barrow let fall before the door does not keep them out. */
    if (r > 0 || (o.round > s.time && hypot(q.x - o.x, q.y - o.y) < 45)) { indoors(s, v); o.lead = 0; o.then = null; o.fear = 'hurry'; goIn(s, o); }
  }

  // ==== Who is out, and where =====================================================
  let openPosts = [], openN = 0, edgeW = [], edgeSum = 1; const bodies = [], taken = new Map(), tables = new Map(); // tables: how many sit together
  /* Twice a second: what is empty, how many the streets here want, and small matters. */
  /* apart: the village has people only while he is near it. From inside the walls and from deep in the wood nobody sees them, and the town keeps all of its own. The same goes for the tavern on the road. In the last quiet evening the village belongs to the people of evening.js. */
  function census(s, again) { // `again`: a loaded game, whose lists are made anew and nothing else
    const P = plan(), G = s.town, p = s.player, day = s.mode === 'day', V = geo.world.village, apart = V && (!!s.evening || hypot(p.x - V.x, p.y - V.y) > (p.x > 6250 ? 1500 : 1900)), inn = (geo.world.rooms || []).find((q) => q.kind === 'tavern'), away = !inn || p.x > 6250 || hypot(p.x - inn.x, p.y - inn.y) > 1700; taken.clear(); tables.clear(); bodies.length = hurts.length = 0; let out = 0, near = 0; for (const o of s.people) { if (o.wild && !o.name && P.folk) woodman(s, o); if (o.mode === 'dead') { if (!o.stash) bodies.push(o); else o.sheet = o.since = 0; continue; } if (o.maim > 0 && o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone') hurts.push(o); if (o.wild || o.his || o.tour || o.eve || o.mark || o.mode === 'in' || o.mode === 'gone') continue; const d = reach(o, p); if (d < T.ring + 200) out++; if (d < 1500) near++; if (o.post !== null) { taken.set(o.post, o.id); const q = P.posts[o.post]; if (q.room && o.plan === 'hold') tables.set(q.g, (tables.get(q.g) || 0) + 1); } }
    for (const o of s.guards) if (o.mode === 'dead' && !o.stash) bodies.push(o); // a man of the watch is covered and carried off like anybody else
    openN = 0; let posts = 0; for (const q of P.posts) { if ((q.room ? away : apart && P.edges[q.e].village) || reach(q, p) > T.ring - 100 || (q.k + s.seed * 0.137) % 1 > (day ? q.day : q.night) * (G.seen[q.e] && !q.room ? T.seen.fewer : 1)) continue; posts++; if (!taken.has(q.i) && !wary(s, q.e) && manned(s, q, null)) openPosts[openN++] = q.i; }
    edgeSum = 0; P.edges.forEach((E, i) => { let n = 0; for (let k = 0; k < 5; k++) { const t = E.L * (0.1 + 0.2 * k); if (max(abs(E.ax + E.ux * t - p.x), abs(E.ay + E.uy * t - p.y)) < T.ring - 100) n++; } edgeW[i] = wary(s, i) || (apart && E.village) ? 0 : (E.L / 1000) * (n / 5) * E.busy * (G.seen[i] ? T.seen.fewer : 1); edgeSum += edgeW[i]; }); if (again) return; const want = edgeSum * (day ? T.dense.day : T.dense.night) + posts; G.want = Math.round(min(s.people.filter((q) => !q.his).length, want * clamp(T.full[s.mode] / (want || 1), 1, 1.5))); // in the outer streets a few more, so that no corner is empty
    G.out = out; G.near = near;
    if (P.well && day && !s.evening && reach(P.well, p) < 1900) { const l = G.well = G.well.filter((id) => s.people.some((o) => o.id === id && o.plan === 'queue' && o.mode === 'walk')); if (l.length < min(6, P.well.line.length)) for (const o of s.people) if (o.mode === 'walk' && o.plan === 'street' && o.job === 'walker' && !o.lead && !o.train && hypot(o.x - P.well.x, o.y - P.well.y) < 900) { l.push(o.id); o.plan = 'queue'; o.job = 'well'; o.carry = 'pail'; o.path = null; o.t = 0; break; } } else if (G.well.length && !day) G.well = [];
    for (const b of bodies) tend(s, b);
    // Somebody passing by stops where there is room for one more
    for (let n = 0; n < 5 && openN; n++) { const q = P.posts[openPosts[(rnd(s) * openN) | 0]]; if (taken.has(q.i)) continue; const R = q.job === 'seller' || q.job === 'preacher' || q.job === 'listener' || q.job === 'docker' ? 950 : 330; for (const o of s.people) if (o.mode === 'walk' && o.plan === 'street' && (o.job === 'walker' || (R > 400 && o.job === 'porter')) && !o.lead && !o.train && abs(o.x - q.x) < R && abs(o.y - q.y) < R && hypot(o.x - q.x, o.y - q.y) > 40 && !(q.room && o.sated > s.time) && belongs(o, q) && !(s.talk && s.talk.id === o.id)) { take(s, o, q); taken.set(q.i, o.id); break; } }
    together(s); for (const k in G.wary) if (G.wary[k] < s.time) delete G.wary[k]; for (const k in G.shut) if (G.shut[k] < s.time) { delete G.shut[k]; } for (const k in G.rest) if (G.rest[k] < s.time) delete G.rest[k]; if (s.litter.length) s.litter = s.litter.filter((l) => (l.t -= 0.5) > 0);
  }
  // ==== What happens to the dead ==================================================
  const L = T.lain, corpse = (s, id) => bodies.find((b) => b.id === id && b.mode === 'dead' && !b.stash), jaws = (s, b) => { const p = s.player; return b.air || b.held || b.dragged || [p.eat, p.drag, p.tuck, p.hold, p.attack].some((q) => q && q.id === b.id); };
  const idle = (o) => o.mode === 'walk' && o.plan === 'street' && o.job === 'walker' && !o.lead && !o.train && o.carry !== 'barrow';
  /* Twice a second for every body that lies in the open. Found: people gather, one of his own comes, somebody brings a sheet, two men carry him off. b.since is when he was found, b.sheet that he is covered, b.borne the one who walks in front. */
  function tend(s, b) {
    const p = s.player; if (jaws(s, b)) { b.sheet = b.since = b.borne = 0; b.wept = false; return; } if (b.borne) { if (!s.people.some((o) => o.id === b.borne && bearing(o))) setDown(b, s); return; }
    if (!b.since) { if (b.wept || b.found) { b.since = s.time; b.kin1 = b.calls = 0; b.next = 0; } return; } const age = s.time - b.since, torn = b.eaten > L.eaten, low = abs((b.z || 0) - max(geo.world.ground(b.x, b.y), -20)) < 45;
    b.lost = dark(s, b.x, b.y, b.z || 0) ? (b.lost || 0) + 0.5 : 0; if (b.lost > L.gone) { b.mode = 'gone'; return; } if (age < 5 || !low || reach(b, p) > 1900 || !quiet(s, b.x, b.y) || s.time < b.next) return;
    let n = 0, bring = false, men = 0; for (const o of s.people) if (o.mode === 'walk') { if (o.wake === b.id && o.then === 'mourn') n++; if (o.load === b.id) { if (o.plan === 'shroud') bring = true; if (o.plan === 'bear') men++; } }
    const near = (x, y) => geo.clear(x, y, 11, geo.world.ground(x, y), 60), ring = (o) => { const R = (torn ? 66 : 40) + (n % 2) * 14; for (const k of [n % 3 - 1, 0, 1, -1, 2, -2]) { const a = atan2(o.y - b.y, o.x - b.x) + k * 0.8, x = b.x + cos(a) * R, y = b.y + sin(a) * R; if (!near(x, y)) continue; o.wake = b.id; walkTo(o, x, y, 'mourn'); return true; } return false; }; // against a wall he stands where there is room
    if (n < (torn ? 3 : 5) && !s.people.some((o) => idle(o) && o.wake !== b.id && hypot(o.x - b.x, o.y - b.y) < 750 && ring(o)) && s.mode === 'night' && n < 2 && (b.roused || 0) < 2) { // round one that was eaten from they stand further off, and not so many come. By night hardly anybody passes: then the neighbours come out of the nearest door
      const d = shelter(s, { x: b.x, y: b.y, from: [b.x, b.y] }, 2), o = d && reach(d, p) >= 90 && comes(s, d, b, 'peek', ''); if (o) { b.roused = (b.roused || 0) + 1; o.load = 0; o.trip = 60; if (!ring(o)) onStreet(s, o); }
    }
    if ((b.kin1 || 0) < 2 && b.group === 'person' && age > (b.kin1 ? L.sent : 9)) { b.kin1 = (b.kin1 || 0) + 1; const k = kinOf(s, b, b.kin1 > 1); if (k) b.kin1 = 2; if (k) { ring(k); k.stay = 40; } }
    if (men || bring || !b.sheet && age < (torn ? L.torn : L.sheet) || b.sheet && s.time - b.sheet < L.off - L.sheet || b.calls > 4) return; const d = shelter(s, { x: b.x, y: b.y, from: [b.x, b.y] }, 2); if (!d || reach(d, p) < 90) { b.next = s.time + 3; return; }
    b.next = s.time + L.again; b.calls = (b.calls || 0) + 1; if (!b.sheet) { const o = comes(s, d, b, 'shroud', ''); if (o) { o.carry = 'sheet'; tell(s, o, fresh(s, SHEET)); } return; }
    const a = comes(s, d, b, 'bear', 'porter'), c = a && comes(s, d, b, 'bear', 'porter'); if (!c) return; a.mate = c.id; c.mate = a.id; a.side1 = 1; c.side1 = -1; c.x -= cos(d.out) * 4; tell(s, a, fresh(s, BIER.come));
  }
  /* Out of a door for this one thing. */
  function comes(s, d, b, plan1, job) {
    let o = s.people.find((q) => q.mode === 'in' && !q.wild && !q.inside && !(q.maim > 0) && q.hp > 0); if (!o) { o = person(s); s.people.push(o); } const v = plan().edges[d.e].village; clean(o); become(s, o, job, job ? { men: v } : { door: d.i, village: v }); outOf(s, o, d); Object.assign(o, { mode: 'walk', act: 'walk', plan: plan1, load: b.id, mate: 0, then: 'reach', job: 'walker', carry: undefined, fear: null, gen: 0, t: 0, fails: 0, st: 0, round: 0, train: 0 }); return o;
  }
  /* One of his own people, if any of them has a door near here or is about already. Later on somebody has run for them, wherever they live. */
  function kinOf(s, b, sent) {
    const f = folkOf(b.id), P = plan(), p = s.player; if (!f) return null; for (const id of f.kin) { const q = s.people.find((o) => o.id === id); if (q && idle(q) && hypot(q.x - b.x, q.y - b.y) < 1500) return q; const k = folkOf(id); if (!k || k.home === null || !free(s, id, null, true)) continue; const d = sent ? shelter(s, { x: b.x, y: b.y, from: [b.x, b.y] }, 2) : P.doors[k.home]; if (!d || hypot(d.x - b.x, d.y - b.y) > 1500 || reach(d, p) < 90 || reach(d, p) > 1900) continue; const o = comes(s, d, b, 'street', ''); o.load = 0; wear(s, o, k); onStreet(s, o); return o; } return null;
  }
  const bearing = (o) => o.plan === 'bear' && o.mode === 'walk' && o.hp > 0;
  function setDown(b, s) { b.borne = 0; b.z = geo.floorAt(b.x, b.y, (b.z || 0) + 4); b.next = max(b.next || 0, s.time + L.again * 0.5); }
  const quit = (s, o) => { o.load = o.mate = 0; o.carry = undefined; o.then = null; onStreet(s, o); o.act = 'walk'; o.nervy = 0; };
  /* Whoever brings the sheet, and the two with the bier. The one in front finds the way; the body and the man behind hang on him like a cart on its horse. */
  function bear(s, o, dt) {
    const b = corpse(s, o.load), q = o.plan === 'bear' ? s.people.find((v) => v.id === o.mate) : null; if (!b || jaws(s, b) || o.fails > 3 || o.t > (o.then === 'carry' ? 150 : 45) || (o.plan === 'bear' && (!q || !bearing(q) || q.load !== b.id))) { if (b && b.borne === o.id) setDown(b, s); quit(s, o); return; }
    if (o.plan === 'shroud') {
      if (o.then === 'reach') { if (hypot(b.x - o.x, b.y - o.y) < 28) { o.then = 'lay'; o.act = 'lift'; o.t = o.speed = 0; } else if (round(s, o, b.x, b.y, K.walk * 1.5, dt, 22, beside(s, o, true)) < 0) o.fails++; return; }
      o.speed = 0; o.act = 'lift'; face(o, atan2(b.y - o.y, b.x - o.x), dt, 6); if (o.t > 1.3) { b.sheet = s.time; b.wept = true; quit(s, o); if (b.eaten > L.eaten) tell(s, o, fresh(s, TORN.mourn)); /* he had to look */ o.wake = b.id; o.then = 'mourn'; hold(o, 'mourn', 8, atan2(b.y - o.y, b.x - o.x)); } return;
    }
    if (o.then === 'reach') { const x = b.x + cos(b.heading) * L.half * o.side1, y = b.y + sin(b.heading) * L.half * o.side1, e = hypot(x - o.x, y - o.y); if (e < 12 || (e < 45 && o.t > 25)) { o.then = 'stand'; o.speed = 0; } else if (round(s, o, x, y, K.walk * 1.2, dt, 9, beside(s, o, true)) < 0) o.fails++; return; }
    if (o.then === 'stand') { o.speed = 0; o.act = 'wait'; face(o, atan2(b.y - o.y, b.x - o.x), dt, 6); if (q.then === 'stand' || q.then === 'lift') { o.then = 'lift'; o.t = 0; if (o.side1 > 0) tell(s, o, fresh(s, BIER.lift)); } return; }
    if (o.then === 'lift') {
      o.speed = 0; o.act = 'lift'; if (o.t < 1.5 || o.side1 < 0) return; if (q.then !== 'lift') return; const c = geo.world.spots.church, d = (b.calls < 4 && doors(b.x, b.y, 750).reverse().find((v) => hypot(v.x - b.x, v.y - b.y) < 750 && v.e === streetAt(plan(), b.x, b.y).i)) || shelter(s, { x: b.x, y: b.y, from: [b.x, b.y] }, 2), to = c && hypot(c.x - b.x, c.y - b.y) < L.church ? [c.x, c.y + 24] : d ? [d.x, d.y] : null; if (!to) { b.calls = 9; quit(s, o); return; }
      for (const v of [o, q]) { v.then = 'carry'; v.act = 'walk'; v.carry = 'bier'; v.t = 0; v.path = null; } o.goal = to; o.door = to[0] === (d && d.x) ? d.i : null; b.borne = o.id; b.wept = true; for (const v of s.people) if (v.wake === b.id && v.mode === 'walk' && v.act === 'mourn') v.stay = min(v.stay, v.t + 2 + v.nerve * 6); return;
    }
    o.act = 'walk'; if (b.borne !== o.id) { if (b.borne !== q.id) { quit(s, o); return; } o.speed = q.speed; return; } // the one behind is moved by the one in front
    if (s.time > (o.yell || 0)) { o.yell = s.time + 9; if (o.t > 4) word(s, o, fresh(s, BIER.walk)); } const g = o.goal, off = beside(s, o), R = round(s, o, g[0], g[1], hypot(o.x - q.x, o.y - q.y) > L.half * 2.3 ? L.walk * 0.4 : L.walk, dt, o.door === null ? 40 : 18, off); /* and the one in front waits for him */ if (R < 0) o.fails++;
    let dx = o.x - q.x, dy = o.y - q.y, e = hypot(dx, dy) || 1; if (e > L.half * 2) { const m = min(e - L.half * 2, 100 * dt), x = q.x, y = q.y; let w = geo.push(x + (dx / e) * m, y + (dy / e) * m, q.r, q.z, q.tall); if (m > 0.2 && hypot(w.x - x, w.y - y) < m * 0.5) { const b1 = past(q, atan2(dy, dx)); if (b1 !== null) w = geo.push(x + cos(b1) * 100 * dt, y + sin(b1) * 100 * dt, q.r, q.z, q.tall); } /* caught on a corner: he steps round it */ q.x = w.x; q.y = w.y; q.z = geo.floorAt(q.x, q.y, q.z); } dx = o.x - q.x; dy = o.y - q.y; e = hypot(dx, dy) || 1; if (e > L.half * 2.9) { setDown(b, s); return; } // something came between them
    q.heading = atan2(dy, dx); b.x = (o.x + q.x) / 2; b.y = (o.y + q.y) / 2; b.z = (o.z + q.z) / 2 + L.high; b.heading = q.heading; b.kx = b.ky = 0; o.hid = dark(s, b.x, b.y, b.z) ? (o.hid || 0) + dt : 0;
    if (R > 0 || o.hid > 8) { b.mode = 'gone'; b.borne = 0; const door = o.door; for (const v of [o, q]) { quit(s, v); if (door !== null) { v.door = door; goIn(s, v); } } }
  }
  /* The wood's own people have names too, but no door and no family. */
  function woodman(s, o) { const f = plan().folk.folk.find((q) => q.kind === o.kind && !s.people.some((v) => v.name === q.name) && !s.dead.concat(s.before || []).some((v) => v.name === q.name)); if (f) { o.name = f.name; o.kin = []; } }
  /* A few people a step: those left far behind come round again, those indoors come out when it is quiet. */
  function direct(s) {
    const G = s.town, p = s.player, P = plan(), l = s.people.filter((q) => !q.his), n = l.length; if (!n) return; let made = 0; for (let k = 0; k < 8 && made < 2; k++) { const o = l[(G.i = (G.i + 1) % n)]; if (o.mode === 'dead' || o.mode === 'gone' || o.hp <= 0) continue;
      if (o.wild || o.inside || apart1(o)) continue; // the wood's own people are wood.js's, and one never comes out
      if (o.mode === 'in') { if (s.time >= o.until && !o.maim && !o.cut && looks(s, o)) { made++; G.out++; continue; } if (s.time < o.until || G.out >= G.want) continue; made++; if (o.maim || o.cut) { become(s, o, ''); o.door = null; } const d = o.door !== null && o.door !== undefined ? P.doors[o.door] : null, q = d ? reach(d, p) : 1e9; if (d && q < T.ring - 300 && rnd(s) < 0.7) { if (wary(s, d.e)) { o.until = s.time + 3 + rnd(s) * 6; continue; } if (q < 90) continue; const job = o.job; clean(o); o.fear = null; o.carry = undefined; outOf(s, o, d); role(s, o, P.edges[d.e], s.mode === 'day'); second(s, o, d); if (job === 'drunk' && o.job === 'walker') o.job = 'drunk'; } else if (!enter(s, o)) continue; G.out++; }
      else if ((o.mode === 'walk' || o.mode === 'crawl') && reach(o, p) > T.ring + 250) { made++; if (G.out < G.want) { if (enter(s, o)) G.out++; } else { clean(o); o.mode = 'in'; o.until = s.time + 1; } } }
  }
  // ==== Talk of the town ==========================================================
  /* Words have dice of their own: which line it is changes nothing else in a game. */
  const luck = (s) => { const v = sin((s.town.word = (s.town.word + 1) % 1e6) * 78.233 + s.seed * 12.9898) * 43758.5453; return v - floor(v); };
  /* On the last quiet evening nobody has had a bad night yet: what speaks of one is left out. */
  const UNEASY = /roof last night|whole sheep|It’s the nights|dogs wouldn’t stop|Twice the guards|before dark|bar the shutters|hour’s sleep|walk when it’s light|if you’re afraid/, calmDay = (s) => !!s.story && s.story.part === 'evening';
  /* A line that has not been heard for the longest time. A talk is known by its first turn. */
  function fresh(s, l) { if (calmDay(s)) { const c = l.filter((q) => !UNEASY.test(typeof q === 'string' ? q : q.join(' '))); if (c.length) l = c; } const L = s.town.last, n = (luck(s) * l.length) | 0, name = (q) => (typeof q === 'string' ? q : q[2]); let b = l[n], bv = 1e9; for (let k = 0; k < l.length; k++) { const q = l[(n + k) % l.length], v = L.lastIndexOf(name(q)); if (v < bv) { bv = v; b = q; } } L.push(name(b)); if (L.length > 90) L.shift(); return b; }
  /* As long as it takes to read. A drunk who has just spoken only moves his lips. Returns the seconds. */
  const long = (l) => clamp(1.2 + l.length * 0.035, 1.6, 2.8), tipsy = (s, o) => o.job === 'drunk' && s.time < s.town.sober;
  function tell(s, o, l, t) { const G = s.town; if (tipsy(s, o)) return 0; if (o.job === 'drunk') { G.sober = s.time + T.talk.drunk; G.sang = [s.time, o.x, o.y]; } t = t || long(l); o.spoke = s.time + t; say(s, o, l, t); return t; }
  const audible = (s, o, r) => o.mode === 'walk' && !o.wild && !o.inside && o.act !== 'sleep' && hypot(o.x - s.player.x, o.y - s.player.y) < r && abs(o.z - s.player.z) < 200;

  /* Who stands or walks together near you, and could talk: a knot, two side by side, somebody at a stall; at night a man in the street and a window. */
  const seated = (o) => o.post !== null && o.post !== undefined && !!plan().posts[o.post].room;
  function company(s) {
    const P = plan(), l = [], by = {}; for (const o of s.people) {
      if (!audible(s, o, T.talk.hear) || hushed(o) || apart1(o)) continue; const q = o.post !== null ? P.posts[o.post] : null;
      if (o.plan === 'hold' && q && (q.job === 'talk' || q.room)) (by[q.g] = by[q.g] || []).push(o);
      else if (o.plan === 'follow' && o.job !== 'monk') { const a = s.people.find((v) => v.id === o.lead); if (a && a.mode === 'walk' && a.plan === 'street' && hypot(a.x - o.x, a.y - o.y) < 60) l.push({ key: 'p' + a.id, who: [a, o] }); }
      else if (o.plan === 'hold' && o.act === 'buy') { const a = s.people.find((v) => v.mode === 'walk' && v.plan === 'hold' && v.post !== null && P.posts[v.post].stall === o.at); if (a) l.push({ key: 's' + o.at, who: [o, a], from: HAGGLE }); }
      else if (s.mode === 'night' && o.plan === 'street' && WINDOW[o.job] && !o.lead && !o.train && !tipsy(s, o) && !s.player.hunted && s.time > s.town.sill) { const d = doors(o.x, o.y, 130)[0]; if (d) l.push({ key: 'window', who: [o], from: WINDOW[o.job], d }); }
    }
    for (const g in by) if (by[g].length > 1) l.push({ key: 'g' + g, who: by[g], inn: seated(by[g][0]) }); return l;
  }
  /* What they could talk about: what has just happened, who has not come home, or nothing much. */
  function topic(s, n, inn) {
    const G = s.town, N = G.news, gone = missed(s), age = N ? s.time - N.t : 1e9, of = age > 8 && age < 260 && luck(s) < 0.6 ? (N.k === 'hurt' ? 'wolf' : N.k) : gone.length && luck(s) < 0.5 ? 'missing' : '', who = of === 'missing' ? gone[(luck(s) * gone.length) | 0].name : of === 'dead' || of === 'torn' ? N.who : '';
    const l = known(TALKS, who).filter((t) => t[1] === of && (t[0] === 'any' || t[0] === (inn ? 'inn' : s.mode)) && t.every((q, i) => i < 2 || +q[0] < n)); return l.length ? { t: fresh(s, l), who } : null;
  }
  /* A talk begins. They stay until it is over. */
  function meet(s, l) {
    const G = s.town; l = l.filter((c) => !(G.rest[c.key] > s.time)); if (!l.length) return false; const c = l[(luck(s) * l.length) | 0], of = c.from ? { t: fresh(s, c.from) } : topic(s, c.who.length, c.inn); if (!of) return false; const t = of.t;
    let who = c.who; if (!c.from) { const k = (luck(s) * who.length) | 0; who = who.slice(k).concat(who.slice(0, k)); } const at = G.news ? G.news.at : '', turns = t.slice(2).map((q) => [+q[0], put(q.slice(2), at, of.who)]), long1 = turns.reduce((n, q) => n + long(q[1]) + 0.15, 0.5);
    if (c.d) { const o = who[0], d = c.d; hold(o, 'wait', long1, atan2(d.dy - o.y, d.dx - o.x)); o.then = null; who = [o, inside(s, d)]; G.sill = s.time + long1 + 8; } else for (const o of who) if (o.plan === 'hold') o.stay = max(o.stay, o.t + long1);
    G.rest[c.key] = s.time + long1 + T.talk.rest * (c.d ? 2 : 1); G.chat = { who: who.map((o) => o.id), turns, i: 0, at: s.time, now: 0 }; return true;
  }
  /* Something said under his breath, not often. */
  const low = (s, o, l) => { o.low = s.time + T.round.low; s.town.hiss = s.time + T.round.hiss; tell(s, o, fresh(s, l)); };
  /* It goes on turn by turn, and breaks off when one of them runs, falls or walks away. True while it lasts. */
  function chat(s) {
    const c = s.town.chat; if (!c) return false; const l = c.who.map((id) => s.people.find((o) => o.id === id)), a = l[0], over = c.i >= c.turns.length && s.time >= c.at;
    if (over || l.some((o) => !o || o.hp <= 0 || !(o.inside || (o.mode === 'walk' && !o.held && !(o.eye > s.time && o.nervy > s.time))) || hypot(o.x - a.x, o.y - a.y) > 170)) { s.town.chat = null; return false; } if (l.some(hushed)) { s.town.chat = null; const o = s.town.hiss > s.time ? null : l.find((v) => !v.inside && !(v.low > s.time)); if (o) low(s, o, ROUND.hush); return false; }
    if (s.time >= c.at) { const [k, text] = c.turns[c.i++]; c.now = c.who[k]; c.at = s.time + tell(s, l[k], text) + 0.15; } for (const o of l) o.talk = o.id === c.now ? 1 : 2; return true;
  }

  /* The doors round a point, the nearest first. */
  function doors(x, y, r) { const P = plan(), cx = floor(x / 400), cy = floor(y / 400), l = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const d of P.cells.get(cx + i + ',' + (cy + j)) || []) { const e = hypot(d.x - x, d.y - y); if (e < r) l.push([e, d]); } return l.sort((a, b) => a[0] - b[0]).map((q) => q[1]); }
  /* Whoever speaks behind a shutter is one somebody nobody ever sees: he is only put behind the window over that door, so that the words stand there. */
  function inside(s, d) {
    let o = s.people.find((q) => q.inside); if (!o) { o = { id: -1, inside: 1, group: 'person', kind: 'wife', job: 'inside', look: 0, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, r: 10, tall: 66, heading: 0, hp: K.hp, mode: 'in', t: 0, speed: 0, pacek: 1, nerve: 0, until: 1e9, trip: 0, knows: 0, gen: 0, from: null, fear: null }; clean(o); s.people.push(o); }
    const h = geo.world.houses[d.h]; o.x = o.px = d.dx; o.y = o.py = d.dy; o.z = o.pz = (h.floors > 1 ? h.g + h.fh * 0.5 : h.g * 0.7) - 90; s.town.pane = d.h; return o;
  }
  /* The house under his feet, if he is up on one. */
  function under(p) { if (p.z < 60) return -1; let b = -1, bz = -1e9; for (const q of geo.near(p.x, p.y, 4)) { if (q.kind !== 'house' || q.h === undefined || q.top > p.z + 12) continue; const dx = p.x - q.x, dy = p.y - q.y; if (abs(dx * q.c + dy * q.s) < q.hw + 4 && abs(dy * q.c - dx * q.s) < q.hd + 4 && q.top > bz) { bz = q.top; b = q.h; } } return b; }
  /* Voices behind the shutters at night: about steps on the roof, the bell, a scream, a drunk, whoever goes by, and otherwise among themselves. */
  function shutters(s) {
    const G = s.town, p = s.player; if (s.mode !== 'night' || G.chat) return false; const up = under(p), R = T.talk.sill, any = (l) => l[(luck(s) * min(4, l.length)) | 0], heard = (l) => l.filter((q) => hypot(q.x - p.x, q.y - p.y) < 600); let d = null, l = null, wait = 9 + luck(s) * 9;
    if (up >= 0 && (G.over !== up || s.time > G.overT)) { d = plan().doors.find((q) => q.h === up); if (d) { l = SILL.roof; G.over = up; G.overT = s.time + 15; wait = 5; } }
    if (!d) {
      if (s.time < G.sill) return false; const near = doors(p.x, p.y, R).filter((q) => q.h !== G.pane); if (!near.length) return false; const ago = (q, t, r) => q && s.time - q[0] < t && hypot(q[1] - p.x, q[2] - p.y) < r;
      if (s.watch && s.watch.alarm > 0) { l = SILL.bell; d = any(near); wait += 8; } else if (ago(G.loud, 14, 500)) { l = SILL.scream; d = any(heard(doors(G.loud[1], G.loud[2], 260))); } else if (ago(G.sang, 7, 400)) { l = SILL.drunk; d = heard(doors(G.sang[1], G.sang[2], 260))[0]; }
      else if (p.hunted) return false; else if (p.z < 40 && p.speed > 60 && hypot(near[0].x - p.x, near[0].y - p.y) < 170) { l = SILL.street; d = near[0]; } else if (luck(s) < 0.5) { l = SILL.quiet; d = any(near); } if (!d) return false;
    }
    G.sill = s.time + wait; tell(s, inside(s, d), fresh(s, l)); return true;
  }

  /* The hour as it is said: ten o'clock, past ten, half past ten, near eleven. */
  function clock(t) { const h = floor(t) % 12, f = t - floor(t), n = CLOCK[h], l = f < 0.12 ? n + (h ? ' o’clock' : '') : f < 0.35 ? 'past ' + n : f < 0.65 ? 'half past ' + (h ? n : 'twelve') : 'near ' + CLOCK[(h + 1) % 12]; return l[0].toUpperCase() + l.slice(1); }
  /* The watchman calls it: the nearest one on the stroke, any other when he comes by. Never while the bell rings. */
  function hour(s) {
    const G = s.town, N = s.night, p = s.player; if (s.mode !== 'night' || !N || !N.part || (s.watch && s.watch.alarm > 0) || s.said.length > 3) return false; const h = floor(N.hour), f = N.hour - h, stroke = G.struck !== h && f < 0.12; if (!stroke && s.time < G.bell) return false;
    let b = null, bd = T.talk.call; for (const o of s.people) if (o.job === 'watch' && (stroke || o.called !== h) && audible(s, o, bd) && !(G.chat && G.chat.who.includes(o.id))) { bd = hypot(o.x - p.x, o.y - p.y); b = o; } if (!b) return false;
    G.struck = b.called = h; G.bell = s.time + T.talk.watch; const w = N.weather, n = G.news, age = n ? s.time - n.t : 1e9, known = age < 200 && n.k !== 'horse', l = clock(N.hour), add = known && SKY[n.k] ? put(SKY[n.k][0], n.at) : ''; // what everybody has heard of comes first, if it is short enough to be shouted
    tell(s, b, f < 0.12 && STROKE[h] && luck(s) < 0.4 ? fresh(s, STROKE[h]) : l + (add && l.length + add.length < 47 && luck(s) < 0.6 ? add : !known && luck(s) < 0.35 ? fresh(s, SKY.quiet) : fresh(s, (w && SKY[w.sky]) || SKY.clear))); return true;
  }

  /* What somebody would say just now for all to hear, or to nobody: a list to choose from, or null. */
  function mutter(s, o, with1) {
    if (o.kin && o.kin.length && !['hold', 'bear', 'shroud'].includes(o.plan)) { const q = missed(s).find((v) => o.kin.includes(v.id)); if (q) return ASK.map((l) => put(l, '', q.name)); } // his people ask for him by name
    const h = o.low > s.time || o.act === 'mourn' ? null : owing(s, o); if (h && luck(s) < 0.4) { o.low = s.time + T.round.low; return sums1(s, o, h); }
    const n = s.carts.find((c) => c.dead && hypot(c.lies[0] - o.x, c.lies[1] - o.y) < 260); if (n && o.act === 'mourn' && o.wake === -5000 - n.key) return NAG.own; if (n && s.mode === 'day' && o.job !== 'seller' && luck(s) < 0.3) return NAG.by;
    if (o.act === 'mourn') { const b = bodies.find((v) => v.id === o.wake), f = b && folkOf(o.id), i = f ? f.kin.indexOf(b.id) : -1; return i >= 0 ? OWN.map((l) => l.replaceAll('$', f.as[i])) : b && b.eaten > L.eaten ? TORN.mourn : MOURN; } if (o.act === 'buy') return LINES.buyer; if (o.job === 'buyer') return LINES.stroll; if (o.job === 'seller') return LINES.seller.concat(WARES[o.kind] || []);
    if ((o.job === 'porter' && (!o.carry || o.speed < 5)) || (o.job === 'barrow' && o.speed < 5) || tipsy(s, o)) return null; return LINES[o.job] || (with1.has(o.id) ? SCRAPS.any.concat(SCRAPS[seated(o) ? 'inn' : s.mode] || []) : null);
  }
  /* Out of the crowd round you: a talk, a voice from a window, the hour, or a single line. */
  function voices(s) {
    const G = s.town, p = s.player; if (!s.people.length || s.talk || s.time < G.sign.still) return; const on = chat(s); if (s.frame % 15 === 0 && hour(s)) G.voice = max(G.voice, s.time + 1.5); if (s.time < G.voice) return; G.voice = s.time + 1.2 + luck(s) * 1.8 + (on ? 1.5 : 0); if (s.said.length > 3) return;
    const c = company(s); if (!on && luck(s) < 0.55 && meet(s, c)) return; if (shutters(s)) return;
    const with1 = new Set(); for (const q of c) if (!q.from) for (const o of q.who) with1.add(o.id); const l = s.people.filter((q) => !q.his), n = (luck(s) * l.length) | 0, a = on ? l.find((o) => o.id === G.chat.who[0]) : null;
    for (let k = 0; k < l.length; k++) {
      const o = l[(n + k) % l.length]; if (!audible(s, o, T.talk.hear) || o.spoke + (o.job === 'seller' ? T.talk.seller : T.talk.self) > s.time || (a && hypot(o.x - a.x, o.y - a.y) < 170) || apart1(o)) continue; if (hushed(o)) { if (o.low > s.time || G.hiss > s.time || !l.some((v) => v !== o && hushed(v) && hypot(v.x - o.x, v.y - o.y) < 120)) continue; low(s, o, ROUND.hush); return; } const q = mutter(s, o, with1); if (!q) continue; // nobody talks into a talk
      const N = G.news; if (with1.has(o.id) && !LINES[o.job] && N && s.time - N.t > 8 && s.time - N.t < 260 && luck(s) < 0.55) tell(s, o, told(s)); else tell(s, o, fresh(s, q)); return;
    }
  }

  // ==== Talking to the player =====================================================
  /* How near he has to be: over a stall or a counter one talks from further off. */
  const arm = (o) => { const q = o.post !== null && o.post !== undefined ? plan().posts[o.post] : null; return q && o.plan === 'hold' && (q.stall !== undefined || q.room || q.z) ? 100 : 62; };
  const asked = (o) => o.name && !o.inside && o.hp > 0 && !(o.maim > 0) && !o.held && !o.air && !o.stagger && o.act !== 'sleep' && (o.wild ? o.mode === 'stand' : o.mode === 'walk' && !['help', 'peek', 'bear', 'shroud', 'owe'].includes(o.plan));
  /* The nearest one who stands or walks beside him, rather one he faces. */
  function beside1(s) { const p = s.player; let b = null, bd = 1e9; for (const o of s.people) { if (abs(o.x - p.x) > 100 || abs(o.y - p.y) > 100 || abs(o.z - p.z) > 70 || !asked(o) || (o.tour && s.town.round && !s.town.round.over && !['walk', 'shut'].includes(s.town.round.at))) continue; /* at a door the two have no ear for him */ const d = hypot(o.x - p.x, o.y - p.y), v = d + 12 * abs(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)); if (d < arm(o) && v < bd && geo.room(o.x, o.y, o.z) === geo.room(p.x, p.y, p.z)) { bd = v; b = o; } } return b; }
  /* What is left of the nights before (s.before, story.js): who was found last night, his own first, then one whose door is close by or who did the same work; who of his own died longer ago; and who has not come back since any of them. */
  const gang = (f, k) => (f.village ? k.village : !k.village && k.kind === f.kind && ['porter', 'carter', 'smith', 'monk'].includes(f.kind)) && ![f, k].some((v) => v.trade || v.kind === 'beggar');
  function yester(s, o, f, t, q) {
    const P = plan(), l = s.before.filter((v) => v.who === 'person' && v.name && folkOf(v.id)), last = (v) => v.night === s.night.n - 1, was = l.filter((v) => v.found !== null && last(v)), old = l.filter((v) => v.found !== null && !last(v) && f.kin.includes(v.id)), gone = l.filter((v) => v.found === null), as = (v) => f.as[f.kin.indexOf(v.id)], mine = (v) => f.kin.includes(v.id);
    const by = (v) => { const k = folkOf(v.id), d = k.home === null ? null : P.doors[k.home]; return !!d && !geo.room(o.x, o.y, o.z) && k.home !== f.home && hypot(d.x - o.x, d.y - o.y) < T.past; }, one = (m) => m[(luck(s) * m.length) | 0], some = (l1, ...w) => { for (const g of w) { const m = l1.filter(g); if (m.length) return one(m); } return one(l1); };
    if (s.before.some(last)) t.push('morrow'); if (old.length) { const v = one(old), k = folkOf(v.id); t.push('longkin'); Object.assign(q, { long: k.first, longfull: k.name, longsex: k.sex, longas: as(v) }); }
    if (was.length) { const v = some(was, mine, by, (w) => gang(f, folkOf(w.id))), k = folkOf(v.id); t.push('before'); if (mine(v)) t.push('beforekin'); else { if (by(v)) t.push('pastdoor'); if (gang(f, k)) t.push('pastwork'); } Object.assign(q, { past: k.first, pastfull: k.name, pastsex: k.sex, pastas: as(v) }); }
    if (gone.length) { const v = some(gone, mine), k = folkOf(v.id); t.push('astray'); if (mine(v)) t.push('astraykin'); Object.assign(q, { gone: k.first, gonefull: k.name, gonesex: k.sex, goneas: as(v) }); }
  }
  /* The day after: how it ended with the one he followed (s.lead.last, lead.js), and whose horse lies in the lane. Of one who is dead the town knows only what has been found. */
  const ENDED = { clerk: 'clerk', carter: 'carter', kitchen: 'cook' };
  function morning(s, o, t, q) {
    const L = s.lead && s.lead.last, M = L && L.night === s.night.n - 1 && WW.MARKS && WW.MARKS[L.mark], n = (s.nags || []).filter((v) => v && v.man && v.man !== o.id && folkOf(v.man) && !lostTo(s, v.man) && [].concat(v.lies).every(Number.isFinite)).pop();
    if (M && M.id !== o.id) { q.led = M.name; if (L.end === 'talked') t.push(ENDED[L.mark] + 'home', 'letgo'); else if (L.end === 'away') t.push('ranhome'); else if (ENDED[L.mark]) t.push(ENDED[L.mark] + (L.found ? 'dead' : 'lost')); }
    if (n) { t.push('nag'); q.nagat = geo.placeName(n.lies[0], n.lies[1]); q.nagman = folkOf(n.man).first; }
  }
  /* What he is, where he stands and what he knows, in the words of talks.js. */
  function mind(s, o) {
    const G = s.town, F = plan().folk, f = folkOf(o.id), S = geo.world.spots, day = s.mode === 'day', t = [s.mode], q = {}, by = (n, r) => S[n] && hypot(S[n].x - o.x, S[n].y - o.y) < r, W = !day && s.night.weather, inn = geo.room(o.x, o.y, o.z); if (o.wild || !f) return [['wood', 'man', s.mode], q];
    t.push(f.sex === 'f' ? 'woman' : 'man', ['watch', 'keeper'].includes(o.job) ? o.job : f.kind); if (o.job === 'seller' || o.job === 'docker') t.push(o.job); if (f.age > 58) t.push('old'); if (W && /rain|storm/.test(W.sky || '')) t.push('rain'); if (inn && inn.kind === 'tavern') t.push('tavern'); if (f.village) t.push('village'); else if (S.village && by('village', 1900)) t.push('away');
    if (by('market', 900)) t.push('market'); if (by('church', 700)) t.push('church'); if (by('gate', 600) || by('north', 600)) t.push('gate'); if (/Quay/.test(plan().edges[streetAt(plan(), o.x, o.y).i].name)) t.push('quay'); if (G.seen[streetAt(plan(), o.x, o.y).i]) t.push('warned');
    const as = (id) => f.as[f.kin.indexOf(id)], D = s.dead.filter((v) => v.who === 'person' && v.name), mine = D.filter((v) => f.kin.includes(v.id)), dead = mine.find((v) => v.found !== null && s.time - v.found > 15), gone = mine.find((v) => v.found === null && s.time - v.t > 45), own = dead || gone, live = f.kin.filter((id) => !lostTo(s, id)), abed = f.kin.find((id) => G.hurt.includes(id));
    if (own) { const k = F.at(own.id); t.push(dead ? 'kindead' : 'kingone'); if (dead && dead.eaten > 0.3) t.push('eaten'); Object.assign(q, { lost: k.first, lostfull: k.name, lostas: as(own.id), lostsex: k.sex, place: geo.placeName(own.x, own.y) }); }
    if (abed) { const k = F.at(abed); t.push('abed'); Object.assign(q, { hurt: k.first, hurtas: as(abed), hurtsex: k.sex }); } if (live.length) { const id = live[(luck(s) * live.length) | 0], k = F.at(id); t.push('kin'); Object.assign(q, { kin: k.first, kinas: as(id), kinsex: k.sex }); }
    if (s.before && s.before.length) yester(s, o, f, t, q); if (day && !s.story) morning(s, o, t, q);
    const c = D.filter((v) => v.found !== null && s.time - v.found > 25 && !f.kin.includes(v.id)).pop(); if (c) { const k = F.at(c.id); t.push('dead'); if (c.eaten > 0.3) t.push('deadeaten'); Object.assign(q, { deadfull: c.name, deadsex: k ? k.sex : 'm', deadat: geo.placeName(c.x, c.y) }); }
    if (G.saw[o.id]) { t.push('wolf'); q.wolfat = G.saw[o.id]; } if (G.lay[o.id]) { t.push('body'); q.deadat = G.lay[o.id]; }
    const h = F.houses[f.house]; if (h && h.placed && (h.folk.length === 1 || /^stall/.test(f.trade) || h.folk.indexOf(f.id) < 2 && f.as.some((v) => v === 'wife' || v === 'husband'))) { t.push('boy'); q.boy = h.placed; } if (h && h.paid && f.sex === 'f') { t.push('paid'); q.man = h.paid; }
    const w = owing(s, o); if (w && !(G.told[o.id] || []).some((id) => (w.done ? /^cut-/ : /^due-/).test(id))) { t.push(w.done ? 'dueafter' : 'duebefore'); if (w.done) { const c = scene(w), l = c.say.filter((v) => /\{owed\}/i.test(v)); if (c.got) t.push(c.got); if (!c.item) t.push('onlysum'); if (w.who === o.id) t.push('opened', ...(l[0][0] === 'O' ? ['hefirst'] : []), ...(l.some((v) => v[0] === 'H') ? ['isaid'] : [])); } Object.assign(q, sum1(w)); }
    const B = G.sign; if (o.sets && !mourns(s)) { t.push('bowlwife'); q.one = plan().bowls.one; q.two = plan().bowls.two; } if (B.rang && s.time - B.rang < T.sign.after && !deafTo(o)) t.push('afterbell'); if (s.strays.some((v) => v.mode === 'under' && v.act === 'lie' && v.cart && hypot(v.x - o.x, v.y - o.y) < 260)) t.push('dogs'); if (calmDay(s)) t.push('quiet'); return [t, q];
  }
  /* The talk is over. He goes on with what he was doing. */
  function part(s) { const G = s.town, o = s.people.find((q) => q.id === s.talk.id); if (o && o.mode === 'walk') { o.talk = 0; if (o.plan === 'hold' && o.act === 'talk') o.act = G.did; } s.talk = null; G.party = 0; }
  const TRADED = { smith: 'the smith', merchant: 'who sells salt' }; // said beside the name only as long as he looks for one of them
  /* Whoever knows of the one he could follow tonight (marks.js) tells him of that first, one of them a day. s.talk.lead is the key of him who is spoken of. */
  function leads(s, tags, o) { const g = WW.lead && WW.lead.tells(s, o); if (g) return g; if (WW.lead && WW.lead.line(s) && tags.includes('woman') && !s.town.talked.includes('line-clerk')) return { id: 'line-clerk', key: '', lines: [WW.script.line('ingram-day-4')] }; const k = WW.marks ? WW.marks.hint(s) : ''; if (!k || s.town.talked.includes('mark-' + k)) return null; const h = WW.MARKS[k].hint; return h.who.split('|').some((v) => tags.includes(v)) ? { id: 'mark-' + k, key: k, lines: h.lines } : null; }
  /* E next to somebody: he stops, turns, and says one line for every press. */
  function talking(s, inp) {
    const G = s.town, p = s.player, press = inp && inp.use && !s.prev.use, man = p.form === 'man' && p.state !== 'change' && !s.over; let c = s.talk;
    if (s.time < G.sign.still && !(c && deafTo(s.people.find((q) => q.id === c.id)))) { if (s.tip && s.tip.act === 'talk') s.tip = null; return; } // nobody answers, and nobody is asked
    if (c) { const o = s.people.find((q) => q.id === c.id); if (!man || !o || !asked(o) || hypot(o.x - p.x, o.y - p.y) > arm(o) + 60 || s.noises.some((n) => n.kind === 'scream' && hypot(n.x - p.x, n.y - p.y) < n.r)) part(s); else if (press) { c.t = 0; if (++c.i >= c.lines.length) part(s); else if (c.by) c.name = c.by[c.i]; } else c.t += DT; if (!s.talk && press) { if (s.tip && s.tip.act === 'talk') s.tip = null; return; } }
    c = s.talk; const own = !s.tip || s.tip.act === 'talk', o = man && !c ? beside1(s) : null, deaf = o && o.job === 'agnes' && !faces(s, o); if (own) s.tip = c ? (c.i < c.lines.length - 1 ? { key: 'E', text: 'Go on', act: 'talk' } : null) : o ? { key: 'E', text: (deaf ? 'Call ' : 'Talk to ') + o.name + (WW.lead && !o.wash && WW.lead.has(s, o) ? ', ' + (TRADED[o.kind] || '') : ''), act: 'talk' } : null; if (!o || !press) return;
    if (deaf) { const w = s.people.find((q) => q.job === 'wat'); if (w && hypot(w.x - p.x, w.y - p.y) < T.talk.sill && s.time > G.his.told) { G.his.told = s.time + 6; w.eye = 0; tell(s, w, fresh(s, HIS.deaf)); } return; } // she goes on with what she is doing
    if (o.nervy > s.time || (!o.wild && o.edge !== undefined && wary(s, o.edge))) { tell(s, o, fresh(s, NOT_NOW)); return; } // whoever is afraid does not want to talk
    if (o.his && summoned(s) && o.job === 'agnes') return; if (o.mark && WW.marks) { tell(s, o, WW.MARKS[o.mark.key].says.brush[0]); return; } if (hushed(o)) { low(s, o, ROUND.hush); return; } if (o.sets && G.sign.set < 4 && !mourns(s)) { tell(s, o, fresh(s, SIGNS.wait)); return; } const R = G.round; if (o.tour && R.over && [OSBERT, STICKS].some((id) => lostTo(s, id))) { tell(s, o, fresh(s, NOT_NOW)); return; } // the other one is dead
    const [tags, facts] = o.his ? hisMind(s, o) : o.tour ? [[o.job, s.mode, ...(R && R.over ? ['homeward'] : []), ...(geo.room(o.x, o.y, o.z) ? ['indoors'] : [])], {}] : o.wash ? [[o.job, s.mode, G.wash.met ? 'again' : 'first', !G.wash.shirt ? 'dressed' : had1(G, o) ? 'told' : 'shirt'], {}] : mind(s, o), had = G.told[o.id] || [], new1 = (tags.includes('kindead') || tags.includes('kingone')) && !had.some((id) => /^(mine|gone)/.test(id)), lead = new1 ? null : leads(s, tags, o), q = lead || (WW.talks && (had.length < (o.wash ? T.wash.talks : 2) || new1 || o.his) ? WW.talks.pick(tags, facts, G.talked, had, () => luck(s)) : null); if (!q) { tell(s, o, fresh(s, o.his ? HIS[o.job] : o.tour ? ROUND[o.job] : o.wash ? WASH.later : NOD)); return; }
    G.talked.push(q.id); G.told[o.id] = had.concat(q.id); if (o.wash) G.wash.met = 1; if (G.chat && G.chat.who.includes(o.id)) G.chat = null; G.did = o.act; G.party = (o.tour && (s.people.find((v) => v.tour && v !== o) || {}).id) || o.lead || (o.train ? (s.people.find((v) => v.lead === o.id) || {}).id : 0) || 0; s.talk = { id: o.id, name: o.name, lines: q.lines, i: 0, t: 0 }; if (lead) { s.talk.lead = lead.key; s.talk.what = lead.id; } if (o.his) G.his.back = G.his.back.filter((v) => v !== o.job); if (q.by) { const v = s.people.find((w) => (o.his ? w.his : o.tour && w.tour) && w !== o); s.talk.by = q.by.map((n) => n || o.name); s.talk.name = s.talk.by[0]; s.talk.with = v ? v.id : 0; } s.said = s.said.filter((v) => v.id !== o.id); if (own) s.tip = null;
  }
  /* He stands and looks at the farmer; whoever walks with him waits. */
  function attend(s, o, dt) { const p = s.player, a = atan2(p.y - o.y, p.x - o.x), sits = o.seat || o.act === 'sit'; o.t -= dt; o.st = 0; o.speed = 0; const c = s.talk; o.talk = (c.by ? c.by[c.i] === o.name : c.id === o.id) ? 1 : 2; if (sits) { o.gaze = (o.gaze || 0) + (clamp(wrap(a - o.heading), -1.3, 1.3) - (o.gaze || 0)) * min(1, dt * 6); return; } o.act = 'talk'; o.gaze = (o.gaze || 0) * max(0, 1 - dt * 6); face(o, a, dt, 5); }

  // ==== His own people ============================================================
  /* Agnes and Kester, by day. The crowd leaves them alone: what they do is in DAY, one thing after the other, with the seconds for each.
   * They are only ever there with the man. The moment he begins to change they are gone, and by night there is nobody, so no child is ever where the wolf is. They hear no scream either, and nobody frightens them. After the wolf they stay away for a while, and as long as somebody lies dead near there.
   * s.town.his: `away` 1 he has been away and Kester has not come to him yet, `back` who has not talked to him since, `gone` until when they stay away, `been` 1 they have been there today, `word` when they next say something to each other, `told` when Kester last said that she does not hear, `met` when Agnes last had him before her, `sums` what she has counted. */
  const DAY = { agnes: [['hearth', 34], ['table', 46], ['well', 18], ['hearth', 26], ['table', 38]], wat: [['step', 46], ['draw', 7], ['fire', 2.5], ['bench', 52], ['draw', 7], ['fire', 2.5]] }, BUSY = { hearth: 'work', table: 'work', well: 'draw', draw: 'draw', fire: 'lift', bench: 'sit', step: 'squat' }, HOLDS = { well: 'pail', draw: 'pail', fire: 'pail', bench: 'horse', step: 'horse' };
  const task = (o) => DAY[o.job][o.i % DAY[o.job].length][0], away = (s) => { s.people = s.people.filter((o) => !o.his); if (s.talk && plan().folk.at(s.talk.id) && plan().folk.at(s.talk.id).trade === 'story') { s.talk = null; s.town.party = 0; } };
  /* Agnes is half deaf: she knows of him only when he stands before her. */
  const faces = (s, o) => { const p = s.player; return hypot(p.x - o.x, p.y - o.y) < T.his.arm && abs(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading)) < T.his.side && geo.room(p.x, p.y, p.z) === geo.room(o.x, o.y, o.z); };
  /* A body for somebody of names.js, without a throw of the dice. */
  function figure(s, f, job) { const o = { id: f.id, group: 'person', kind: f.kind, look: f.look, name: f.name, home: f.home, kin: f.kin, job, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, r: 10, tall: 66, heading: 0, hp: K.hp, mode: 'walk', t: 0, speed: 0, pacek: 1, nerve: 0.5, until: 0, trip: 0, knows: s.town.knew.includes(f.id) ? 1e9 : 0, gen: 0, from: null, fear: null }; clean(o); return o; }
  /* Are they there, and what do they say to each other? */
  function his(s) {
    const P = plan(), H = P.his, p = s.player, N = T.his, G = s.town.his || (s.town.his = fresh1().his); if (!H || !P.folk) return; let A = null, W = null; for (const o of s.people) if (o.his) { if (o.job === 'wat') W = o; else A = o; }
    if (s.mode !== 'day' || p.form !== 'man' || p.state === 'change' || p.hunted) { if (A || W) away(s); G.gone = s.time + N.gone; G.been = 1; return; } /* nor while anybody is after him with a blade */ const d = hypot(p.x - H.x, p.y - H.y); G.far = d > N.away ? (G.far || 0) + DT : 0; if (G.far > N.long) { G.away = 1; G.back = ['agnes', 'wat']; }
    if (A && W) {
      if (d > N.near + 300) { away(s); return; } if (s.time < G.word || s.talk || s.said.length > 2 || speaks(s, A) || speaks(s, W) || A.lines || W.come || summoned(s) || hypot(A.x - p.x, A.y - p.y) > T.talk.hear) return; const e = hypot(A.x - W.x, A.y - W.y), a = abs(wrap(atan2(W.y - A.y, W.x - A.x) - A.heading)), R = geo.room(A.x, A.y, A.z), up = e < 130 && a < N.side && geo.room(W.x, W.y, W.z) === R; G.word = s.time + 4; if (!up) return; // she only knows of what she sees, and he knows that
      if (luck(s) < 0.5) tell(s, A, fresh(s, HIS.hers.concat(HIS[W.carry] || [], R ? HIS.indoors : []))); else if (!near1(W) && s.time >= s.town.sign.still) tell(s, W, fresh(s, HIS.his)); else return; G.word = s.time + N.word[0] + luck(s) * (N.word[1] - N.word[0]); return;
    }
    if (d > N.near || s.time < G.gone || (G.been && s.frame % 20) || [s.people, s.guards, s.bosses].some((l) => l.some((o) => o.mode === 'dead' && !o.stash && hypot(o.x - H.x, o.y - H.y) < N.lies))) return; const far = (q) => !G.been || hypot(q[0] - p.x, q[1] - p.y) > 1500 || !geo.sees(p.x, p.y, p.z + 62, q[0], q[1], 46), l = [['agnes', 0], ['wat', G.been ? 3 : 0]].map(([job, i]) => [job, i, [H[DAY[job][i][0]], H.out].find(far)]); if (l.some((q) => !q[2])) return; // never before his eyes
    for (const [job, i, q] of l) { const o = figure(s, WW.names.STORY[job], job); o.his = 1; o.heading = q[2]; if (job === 'wat') { o.r = 7; o.tall = 46; } set(o, q[0], q[1]); Object.assign(o, { plan: 'his', i, there: 0, come: 0, lines: null, next: s.time + 4, carry: HOLDS[DAY[job][i][0]] || null }); s.people.push(o); } G.been = 1;
  }
  /* Something he or she has said still stands there, whoever let it be said: nothing of their own may speak over it. */
  const speaks = (s, o) => s.said.some((v) => v.id === o.id);
  /* What one of them does this step. */
  function hisDay(s, o, dt) {
    const p = s.player, G = s.town.his, H = plan().his, c = s.talk, wat = o.job === 'wat', L = DAY[o.job], what = task(o), q = H[what], d = hypot(p.x - o.x, p.y - o.y), near = d < T.talk.hear; o.t += dt; if (c && (c.id === o.id || c.with === o.id)) { o.lines = null; attend(s, o, dt); return; } o.talk = o.spoke > s.time ? 1 : 0;
    if (!wat && summoned(s)) { const g = plan().round[s.town.round.i].house; o.lines = null; o.there = 0; o.next = s.time + 12; o.carry = null; o.gaze = 0; o.act = 'walk'; const near = onSpot(s, g) ? 50 : 10; if (hypot(g[0] - o.x, g[1] - o.y) > near && go(s, o, g[0], g[1], K.walk * 1.1, dt, near) <= 0) { jam(s, o, dt); return; } o.speed = 0; o.act = o.talk ? 'talk' : 'wait'; face(o, g[2], dt, 5); return; } // the steward has knocked, and Kester has told her
    let look = 0; if (wat ? d < 200 : faces(s, o)) { look = clamp(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading), -1.3, 1.3); if (!wat) { if (s.time - G.met > T.his.turn && d < 90 && !speaks(s, o)) { o.lines = null; o.next = s.time + 5 + tell(s, o, fresh(s, HIS.turn)); } G.met = s.time; } } o.gaze = (o.gaze || 0) + (look - (o.gaze || 0)) * min(1, dt * 6);
    if (!wat && near && s.time > o.next && !c && !speaks(s, o)) { if (o.lines) { if (o.lines.length) o.next = s.time + 0.2 + tell(s, o, o.lines.shift()); else { o.lines = null; o.next = s.time + T.his.sum[0] + luck(s) * (T.his.sum[1] - T.his.sum[0]); } } else if (o.there && s.said.length < 4) sums(s, o, what); }
    if (wat && !o.come && near && s.time > o.next && !(o.spoke > s.time) && what !== 'draw' && what !== 'fire' && !near1(o)) { o.next = s.time + T.his.whistle[0] + luck(s) * (T.his.whistle[1] - T.his.whistle[0]); emit(s, 'whistle', { x: o.x, y: o.y, z: o.z + 40, id: o.id }); }
    if (wat && G.away && !o.come && d < T.his.comes && hypot(p.x - H.x, p.y - H.y) < T.his.off - 40 && abs(p.z - o.z) < 60 && (d < T.his.step || geo.sees(o.x, o.y, o.z + 40, p.x, p.y, p.z + 58))) { G.away = 0; o.come = 1; o.there = 0; o.t = 0; o.path = null; }
    if (o.seat && !(o.there && what === 'bench')) { o.act = 'walk'; if (slip(o, o.seat[0], o.seat[1], K.walk, dt)) o.seat = null; return; } if (dt < 0.02 && !o.seat && !(o.past > s.time)) yields(o, p, d); if (o.come) { toHim(s, o, dt, d); return; }
    if (!o.there) {
      const g = what === 'bench' ? H.via : q; o.act = 'walk'; const r = go(s, o, g[0], g[1], K.walk * (wat ? 1.1 : 0.9), dt, 9); if (r <= 0) { jam(s, o, dt); if (r < 0 && ++o.fails > 3) { o.fails = 0; o.i++; o.t = 0; } return; } // no way there just now: the next thing first
      o.there = 1; o.t = o.fails = o.stuck = 0; o.carry = HOLDS[what] || null; if (what === 'bench') o.seat = H.via;
    }
    if (what === 'bench') { const e = hypot(q[0] - o.x, q[1] - o.y); if (e > 1) slip(o, q[0], q[1], 55, dt); if (e > 9) { o.act = 'walk'; return; } } else if (hypot(q[0] - o.x, q[1] - o.y) > 22) { o.there = 0; o.path = null; return; }
    o.speed = 0; o.act = BUSY[what]; face(o, q[2], dt, 4); if (o.t > L[o.i % L.length][1] && !o.lines) { o.i++; o.there = 0; o.t = 0; o.path = null; if (what !== 'well') o.carry = HOLDS[task(o)] || null; }
  }
  /* His father has come home: he goes to him, stays a moment, and then goes along with him as far as the yard. */
  function toHim(s, o, dt, d) {
    const p = s.player, N = T.his, H = plan().his; if (o.come === 1 && d < 48 && !s.talk) { o.come = 2; o.t = 0; tell(s, o, fresh(s, HIS.comes)); } if (o.t > (o.come === 1 ? 25 : N.with) || hypot(o.x - H.x, o.y - H.y) > N.off) { o.come = 0; o.path = null; o.t = 0; return; }
    if (d < (o.come === 1 ? 48 : 70)) { o.speed = 0; o.act = 'wait'; o.path = null; face(o, atan2(p.y - o.y, p.x - o.x), dt, 6); return; } if (!o.goal || hypot(o.goal[0] - p.x, o.goal[1] - p.y) > 40) o.goal = [p.x, p.y]; o.act = 'walk'; const r = go(s, o, o.goal[0], o.goal[1], o.come === 1 && d > 120 ? K.walk * 2 : K.walk * 1.3, dt, 44); if (r < 0) o.come = 0; else if (r > 0) o.goal = null; else jam(s, o, dt);
  }
  /* Nobody stays caught, and nobody is pushed over: whoever stands where he wants to go gives way a little. */
  function jam(s, o, dt) { o.st = (o.st || 0) + dt; if (o.st < 1) return; const m = hypot(o.x - o.sx, o.y - o.sy); o.st = 0; o.sx = o.x; o.sy = o.y; if (m > 14 || !o.speed) { o.stuck = 0; return; } o.path = null; const p = s.player, q = o.his && plan().his[task(o)], e = hypot(o.x - p.x, o.y - p.y); if (++o.stuck > 1 && (o.tour || o.eve) && e < 60 && abs(o.z - p.z) < 60) { o.past = s.time + 2; return; } /* he is only in the way: they squeeze past him */ if (o.stuck < 5) return; o.stuck = 0; if (q && e < 45 && hypot(q[0] - p.x, q[1] - p.y) > 30) o.past = s.time + 2; else if (e < 45 || !pry(o)) { if (o.i !== undefined) o.i++; o.there = o.come = 0; } }
  function yields(o, p, d) { const k = o.r + p.r + 1; if (p.form === 'man' /* meets() */ || d >= k || d < 0.1 || abs(p.z - o.z) > 40) return; const m = min(2, k - d), q = geo.push(o.x + ((o.x - p.x) / d) * m, o.y + ((o.y - p.y) / d) * m, o.r, o.z, o.tall); o.x = q.x; o.y = q.y; }
  /* She counts what is under her hands, one after the other until all of it has been counted once. */
  function sums(s, o, what) { const G = s.town.his, all1 = SUMS.map((q, i) => i).filter((i) => SUMS[i].at === what); let l = all1.filter((i) => !G.sums.includes(i)); if (!l.length) { const last = G.sums.filter((i) => all1.includes(i)).slice(-3); G.sums = G.sums.filter((i) => !all1.includes(i)).concat(last); l = all1.filter((i) => !last.includes(i)); } if (!l.length) return; const i = l[(luck(s) * l.length) | 0]; G.sums.push(i); o.lines = SUMS[i].say.slice(); }
  /* What one of them is, where, and what he or she is at, in the words of talks.js. */
  function hisMind(s, o) {
    const G = s.town.his, H = plan().his, R = geo.room(o.x, o.y, o.z), v = s.people.find((q) => q.his && q !== o), what = task(o), t = [o.job, s.mode, R ? 'indoors' : hypot(o.x - H.well[0], o.y - H.well[1]) < 130 ? 'well' : 'outside']; if (G.back.includes(o.job)) t.push('back'); if (v && hypot(v.x - o.x, v.y - o.y) < 170 && geo.room(v.x, v.y, v.z) === R && (o.job === 'agnes' || faces(s, v))) t.push('both'); { const R1 = s.town.round; if (R1 && R1.homes[R1.homes.length - 1].done) t.push('notched'); }
    if (o.job === 'wat') { if (o.carry === 'horse' || o.carry === 'pail') t.push(o.carry); } else if (o.there) t.push(what === 'well' ? 'draw' : what); return [t, {}];
  }

  // ==== The steward's round =======================================================
  /* Osbert and the man who carries the sticks, by day, once from door to door through the village. Two people like any others: they run from the wolf and can be hurt.
   * Before he knocks people have their sum ready, near him nobody says a word aloud, and when he has gone they speak of it. He cuts one notch more than is owed, at every door.
   * s.town.round (null by night): `i` the door they are at or on the way to, `at` walk knock open say shut, `t` seconds of that, `k` which turn comes next and `next` when, `cut` until when he carves, `here` 1 while both are about, `back` when they come back, `been` 1 they have been seen today, `calls` 1 something has been said on the way to this door,
   * `over` 1 they are on the way home, 2 nobody of them walks there any more, `home` from when on he sits in his room, `homes` for every door who waits there {who, say, owed, things, done} or null. */
  const OSBERT = WW.names ? WW.names.STORY.osbert.id : 0, STICKS = OSBERT && WW.names.STORY.sticks.id, ROUND = WW.talks ? WW.talks.ROUND : null, scene = (h) => ROUND.scenes.find((c) => c.id === h.say); let stew = null;
  const near1 = (o) => !!stew && hypot(o.x - stew.x, o.y - stew.y) < T.round.hush, local = (o) => { const f = folkOf(o.id); return !!f && f.village; }, hushed = (o) => near1(o) && !o.tour && !o.his && !o.inside && o.plan !== 'owe' && local(o); // people from the town owe him nothing
  const able = (f, c) => c.fits.includes(f.sex === 'm' ? 'm' : f.age < 45 ? 'y' : 'o'); // whose mouth the words are for
  function newRound(s) {
    const P = plan(), D = WW.dice(s.seed * 31 + 19), any = (l) => l[(D() * l.length) | 0], used = [], as = (who, c, owed, things) => ({ who, say: c.id, owed: c.owed || owed, things: c.things || things, done: 0 });
    const homes = P.round.map(() => null), l = P.round.map((q, i) => ({ i, m: q.door < 0 ? [] : P.folk.of(q.door).map(folkOf).filter((f) => f.trade !== 'gone' && !P.folk.houses[f.house].paid && !lostTo(s, f.id) && !(P.bowls && P.bowls.id === f.id)).flatMap((f) => ROUND.scenes.filter((c) => c.fits !== 'agnes' && able(f, c)).map((c) => [f, c])) })), kinds = (h) => new Set(h.m.map((v) => v[1].id)).size;
    for (const h of l.sort((a, b) => kinds(a) - kinds(b) || a.i - b.i)) { if (!h.m.length) continue; const m = h.m.filter((v) => !used.includes(v[1].id)), [f, c] = any(m.length ? m : h.m); used.push(c.id); homes[h.i] = as(f.id, c, 3 + ((D() * 7) | 0), any(ROUND.things)); } // where there is the least choice first, so that nothing is said at two doors
    homes[homes.length - 1] = as(WW.names.STORY.agnes.id, any(ROUND.scenes.filter((c) => c.fits === 'agnes')), 0, '');
    return { i: 0, at: 'walk', t: 0, k: 0, next: 0, cut: 0, here: 0, back: 0, been: 0, calls: 0, over: 0, homes };
  }
  /* What somebody of the village owes, and whether his notch is cut already. null: there is nothing to say about it. */
  function owing(s, o) { const R = s.town.round, f = R && o.name && !o.tour && !o.his && folkOf(o.id); if (!f || !f.village || f.home === null) return null; const i = plan().round.findIndex((q) => q.door === f.home), h = i < 0 ? null : R.homes[i]; return !h || (!h.done && (R.over || (i === R.i && R.at !== 'walk'))) ? null : h; }
  const sum1 = (h) => ({ owed: NUMBER[h.owed], cut: NUMBER[h.owed + 1], things: h.things, name: folkOf(h.who).first }), said = (h, l) => l.replace(/\{(\w)(\w*)\}/g, (m, a, b) => { const v = sum1(h)[a.toLowerCase() + b]; return a === a.toLowerCase() ? v : v[0].toUpperCase() + v.slice(1); });
  /* He whose turn it is to wait for the steward is at home until then. */
  /* What is said about the stick when nobody asks: to oneself, to one of the house who is close by, or in at the own door to those inside. */
  function sums1(s, o, h) {
    const f = folkOf(o.id), d = plan().doors[f.home], k = h.done ? 'after' : 'before', own = plan().folk.of(f.home).filter((id) => id !== o.id && folkOf(id).trade !== 'gone' && !lostTo(s, id)), out = own.map((id) => s.people.find((v) => v.id === id)), l = ROUND[k].slice();
    if (h.done && h.who === o.id) l.push(...ROUND.opened); if (out.some((v) => v && v.mode === 'walk' && !v.inside && hypot(v.x - o.x, v.y - o.y) < 150)) l.push(...ROUND[k + 'mate']); if (out.some((v) => !v) && hypot(d.x - o.x, d.y - o.y) < 130) l.push(...ROUND[k + 'in']); return l;
  }
  const waits = (s, id) => { const R = s.town.round; return !!R && !R.over && R.homes.some((h) => h && !h.done && h.who === id); };
  const summoned = (s) => { const R = s.town.round; return !!R && !R.over && R.at !== 'walk' && R.at !== 'knock' && !(R.at === 'shut' && R.t > 1) && plan().round[R.i].door < 0; };
  function steward(s, jump) {
    const P = plan(), L = P.round, G = s.town, p = s.player, N = T.round; stew = null; if (s.mode !== 'day' || !L) return; const R = G.round || (G.round = newRound(s)); if (R.over > 1) { lodges(s, R, jump); return; }
    let O = null, D = null, shut1 = false; for (const o of s.people) if (o.id === OSBERT) O = o; else if (o.id === STICKS) D = o; else if (o.owes && o.mode === 'in') shut1 = true; if (shut1) s.people = s.people.filter((o) => !(o.owes && o.mode === 'in')); /* back in the house */ const h = R.homes[R.i], q = L[R.i], V = L[L.length >> 1], d = hypot(p.x - V.x, p.y - V.y), next = () => { R.i++; R.at = 'walk'; R.t = R.k = R.calls = 0; if (R.i >= L.length) R.over = 1; }, drop = (ok) => { s.people = s.people.filter((o) => !o.tour || o.hp <= 0 || o.maim > 0 || !ok(o)); }, to = (at) => { R.at = at; R.t = 0; };
    if ([OSBERT, STICKS].some((id) => lostTo(s, id)) || [O, D].some((o) => o && (o.hp <= 0 || o.maim > 0))) R.over = max(R.over, 1); // one of them dead or hurt, today or before: that was the round
    if (R.over) {
      const H = P.lodge; if (O && O.hp > 0) { if (H) R.home = s.time + hypot(H.x - O.x, H.y - O.y) / (K.walk * 0.85); if (O.mode === 'walk' && P.edges[streetAt(P, O.x, O.y).i].village) stew = O; } for (const o of [O, D]) if (o) again(o);
      drop((o) => o.mode === 'in' || (!o.up && unseen(s, o.x, o.y, o.z))); if (!s.people.some((o) => o.tour && !o.up && o.hp > 0 && !(o.maim > 0))) R.over = 2; return;
    }
    if (d > N.near + 300) { if (O || D) drop(() => true); R.here = 0; R.at = 'walk'; R.back = 0; return; }
    if (!O || !D || O.mode === 'in' || D.mode === 'in') {
      if (R.here) { R.here = 0; R.at = 'walk'; R.back = s.time + N.back; } drop((o) => o.mode === 'in'); if (d > N.near || s.time < R.back || (R.been && s.frame % 20) || wary(s, q.e)) return;
      const l = [L[R.i - 1] || q, ...L].filter((c) => hypot(c.x - q.x, c.y - q.y) < 900), far = R.been ? l.filter((c) => unseen(s, c.osbert[0], c.osbert[1]) && unseen(s, c.sticks[0], c.sticks[1])) : l.filter((c) => hypot(c.x - p.x, c.y - p.y) > 500), c = far[0], e = c ? null : l.filter((v) => v.door >= 0 && hypot(v.x - p.x, v.y - p.y) > 200).slice(0, 2); if (!c && e.length < 2) return; // never out of nothing before his eyes: rather out of two doors, like anybody who had fled into a house
      [[O, 'osbert'], [D, 'sticks']].forEach(([o, job], i) => { if (o && o.mode !== 'in') return; const v = figure(s, WW.names.STORY[job], job); v.tour = 1; if (c) { set(v, c[job][0], c[job][1]); v.heading = c[job][2]; } else { const b = P.doors[e[i].door]; set(v, b.x, b.y); v.heading = b.out; emit(s, 'door', { x: b.dx, y: b.dy, z: 40, h: b.h, open: true }); } v.plan = 'round'; s.people.push(v); }); R.been = R.here = 1; return;
    }
    R.here = 1; for (const o of [O, D]) if (o.mode === 'walk' && o.plan !== 'round') { again(o); if (R.at !== 'walk') to('walk'); }
    const W = h && s.people.find((o) => o.id === h.who && !o.his), ran = [O, D, W].find((o) => o && o.from && (o.mode === 'startle' || o.mode === 'flee')); if (ran) for (const o of [O, D]) if (o.mode === 'walk') fright(s, o, 1, ran.from[0], ran.from[1]); // when one of them runs so do the others, and the round goes on at the same door
    if (O.mode !== 'walk' || D.mode !== 'walk') { to('walk'); return; } stew = O; if (s.time < G.sign.still) { R.next += DT; if (R.cut > s.time) R.cut += DT; return; } /* he carves on, and nobody else moves */ if (D.carry !== 'sticks') { D.carry = 'sticks'; s.litter = s.litter.filter((l) => l.kind !== 'sticks'); } O.carry = R.at === 'say' ? 'stick' : null; if (s.talk && (s.talk.id === O.id || s.talk.id === D.id)) return; R.t += DT;
    const A = q.door < 0, H = h && s.people.find((o) => o.id === h.who && o.mode === 'walk' && (A || o.plan === 'owe'));
    if (R.at === 'walk') {
      if (!h || h.done || (A && !H) || R.t > N.slow) next(); else if (O.there && D.there) { to('knock'); emit(s, 'knock', { x: q.x, y: q.y, z: 45 }); }
      else if (R.t > 2 && !R.calls && !s.said.some((v) => v.id === O.id || v.id === D.id) && audible(s, O, T.talk.hear)) { if (R.i % 2) tell(s, O, fresh(s, ROUND.walk)); else tell(s, D, fresh(s, ROUND.crier)); R.calls = 1; }
    } else if (R.at === 'knock') { if (R.t > N.open) { if (A || comesOut(s, h, q)) to('open'); else next(); } }
    else if (!H && R.at !== 'shut') next(); // he is dead, or somebody has hold of him: this door stays without a notch
    else if (R.at === 'open') { if (hypot(H.x - q.house[0], H.y - q.house[1]) < (onSpot(s, q.house) ? 54 : 14) && D.there) { to('say'); R.k = 0; R.next = s.time + 0.5; } else if (R.t > 40) next(); }
    else if (R.at === 'say') {
      if (s.time < R.next) return; const l = scene(h).say; if (R.k >= l.length) { h.done = 1; to('shut'); return; } const who = { O, D, H }[l[R.k][0]], text = said(h, l[R.k].slice(3)); R.k++; const t = audible(s, who, T.talk.hear) ? tell(s, who, text) : long(text); for (const o of [O, D, H]) { o.talk = o === who ? 1 : 2; o.quiet = s.time + t; } R.next = s.time + t + N.gap;
      if (/for the counting/.test(text)) { R.cut = s.time + t + N.cut; R.next = R.cut + N.gap; }
    } else if (R.t > N.rest) next();
  }
  /* Whatever drove him off is over: he goes on with what he was at. */
  const again = (o) => { if (o.mode !== 'walk' || !(o.hp > 0) || o.maim > 0 || o.plan === 'round') return; clean(o); o.plan = 'round'; o.there = o.up = 0; o.fear = null; o.job = o.id === OSBERT ? 'osbert' : 'sticks'; };
  /* Whoever loses sight of him on his way home finds him in his room over Fish Street later, as soon as he can be there. `home`: when that is. */
  /* The last place on his way home from the gate that the player does not see, [x, y, which way he walks]: from there he comes when somebody is waiting for him. */
  function cameBy(s, H) {
    if (!H.way) { const [x, y] = plan().round.away, l = [[x, y], ...(geo.route(x, y, H.via[0], H.via[1], 5000, undefined, H.z) || [])]; H.way = []; for (let i = 1; i < l.length && !(l[i][2] > geo.STEP); i++) { const [a, b] = l[i - 1], m = hypot(l[i][0] - a, l[i][1] - b), h = atan2(l[i][1] - b, l[i][0] - a); for (let t = 0; t < m; t += 60) H.way.push([a + cos(h) * t, b + sin(h) * t, h]); } }
    for (let i = H.way.length - 1; i >= 0; i--) if (unseen(s, H.way[i][0], H.way[i][1])) return H.way[i]; return null;
  }
  function lodges(s, R, jump) {
    const H = plan().lodge, p = s.player; if (!H) return; const d = hypot(p.x - H.x, p.y - H.y), o = s.people.find((v) => v.id === OSBERT);
    if (o) { if (!(o.hp > 0) || o.maim > 0) return; again(o); if (o.mode === 'in') R.home = s.time + T.round.back; if (o.mode === 'in' || (d > T.round.room + 300 && unseen(s, o.x, o.y, o.z))) s.people = s.people.filter((v) => v !== o); return; }
    if (d > T.round.room || s.time < (R.home || 0) || lostTo(s, OSBERT)) return; const up = jump || unseen(s, H.seat[0], H.seat[1], H.z), q = up ? null : cameBy(s, H); if (!up && !q) return;
    const v = figure(s, WW.names.STORY.osbert, 'osbert'); Object.assign(v, { tour: 1, plan: 'round', leg: 1 }); if (up) { set(v, H.seat[0], H.seat[1], H.z); Object.assign(v, { up: 1, there: 1, seat: H.via, act: 'sit', heading: H.seat[2] }); } else { set(v, q[0], q[1]); v.heading = q[2]; } s.people.push(v);
  }
  /* On the way home, through the gate and up the stair. He sits down at his table; his man hangs up the sticks, and goes out again to the next door. In a town without that room both go in at the door next to the gate. */
  /* The door he goes in at when he has done: the nearest when he sets out for it. */
  const outBy = (o) => { const l = plan().doors; if (o.door === null || o.door === undefined) o.door = l.reduce((b, v) => (hypot(v.dx - o.x, v.dy - o.y) < hypot(b.dx - o.x, b.dy - o.y) ? v : b)).i; return l[o.door]; };
  function homeward(s, o, dt) {
    const H = plan().lodge; if (o.leg > 1) goIn(s, o); else if (!H) o.leg = 2; else if (!o.leg) o.leg = 1; else if (o.job === 'osbert') { o.up = 1; o.seat = H.via; } else { o.act = 'work'; face(o, H.pegs[2], dt, 5); if (o.t > T.round.hang) { o.carry = null; o.leg = 2; } }
  }
  /* Whoever waited for the knock. If he is about after all, somebody else of the house opens, and if there is nobody the door stays shut. */
  function comesOut(s, h, q) { const id = [h.who, ...plan().folk.of(q.door)].find((v) => folkOf(v).trade !== 'gone' && !lostTo(s, v) && !s.people.some((o) => o.id === v && o.mode !== 'in')); if (!id) return false; const f = folkOf(id), o = figure(s, f, 'walker'); if (id !== h.who) { h.who = id; if (!able(f, scene(h))) { const l = ROUND.scenes.filter((c) => c.fits !== 'agnes' && able(f, c)); h.say = (l.find((c) => !s.town.round.homes.some((v) => v && v.say === c.id)) || l[0]).id; } } const d = plan().doors[q.door]; wear(s, o, f); set(o, d.x, d.y); Object.assign(o, { plan: 'owe', owes: 1, heading: q.a, door: d.i }); s.people.push(o); emit(s, 'door', { x: d.dx, y: d.dy, z: 40, h: d.h, open: true }); return true; }
  /* What the two of them do this step, and whoever stands before them. */
  /* Tom stands on the very place somebody wants to stand on: then beside him will do. */
  const onSpot = (s, g) => hypot(g[0] - s.player.x, g[1] - s.player.y) < 32;
  function rounder(s, o, dt) {
    const R = s.town.round, L = plan().round, os = o.job === 'osbert', q = L[R.i], H = plan().lodge, D = R.over && o.leg > 1 && outBy(o), g = D ? [D.x, D.y] : R.over ? (o.leg && H ? (os ? H.via : H.pegs) : L.away) : os ? q.osbert : R.at === 'walk' ? q.knock : q.sticks, e = hypot(g[0] - o.x, g[1] - o.y), other = s.people.find((v) => v.tour && v !== o), gap = other && R.over ? (other.leg === o.leg && !other.up ? e - hypot(g[0] - other.x, g[1] - other.y) + (os ? 34 : -34) : 0) : other && R.at === 'walk' ? e - hypot((os ? q.knock : q.osbert)[0] - other.x, (os ? q.knock : q.osbert)[1] - other.y) + (os ? 34 : -34) : 0;
    if (o.up) { if (o.seat) { slip(o, H.seat[0], H.seat[1], 55, dt); o.speed = 0; o.act = 'sit'; if (!(o.quiet > s.time)) o.talk = 0; face(o, H.seat[2], dt, 4); return; } o.up = o.there = 0; } if (!o.goal || o.goal[0] !== g[0] || o.goal[1] !== g[1]) { o.goal = [g[0], g[1]]; o.there = 0; o.path = null; } if (!o.there) { if (o.balk > s.time) { o.speed = 0; o.act = 'wait'; return; } o.act = 'walk'; const r = go(s, o, g[0], g[1], K.walk * clamp(0.85 + gap * 0.008, 0.45, 1.3), dt, onSpot(s, g) ? 54 : 9, R.over ? g[3] : undefined); if (r <= 0 && !(e < 60 && o.stuck > 1)) { if (r < 0) { o.balk = s.time + 2; o.path = null; } jam(s, o, dt); return; } o.there = 1; o.stuck = 0; o.t = 0; } if (R.over) { o.speed = 0; homeward(s, o, dt); return; }
    o.speed = 0; if (!(o.quiet > s.time)) o.talk = 0; o.act = !os && R.at === 'knock' && R.t < 0.9 ? 'work' : os && R.cut > s.time && !(o.quiet > s.time) ? 'carve' : o.talk === 1 ? 'talk' : 'wait'; face(o, g[2], dt, 5);
  }
  function owes(s, o, dt) {
    const R = s.town.round, h = R && !R.over && R.homes[R.i]; if (!h || h.who !== o.id || R.at === 'walk' || R.at === 'knock' || (R.at === 'shut' && R.t > 1)) { const d = plan().doors[o.door]; o.talk = 0; walkTo(o, d.x, d.y, 'in'); return; }
    const g = plan().round[R.i].house; o.act = 'walk'; const near = onSpot(s, g) ? 50 : 10; if (hypot(g[0] - o.x, g[1] - o.y) > near && go(s, o, g[0], g[1], K.walk * 0.7, dt, near) <= 0) return; o.speed = 0; if (!(o.quiet > s.time)) o.talk = 0; o.act = o.talk === 1 ? 'talk' : 'wait'; face(o, g[2], dt, 5);
  }

  // ==== Signs that something is wrong =============================================
  /* The curfew bell, the fourth bowl, the dogs. Nobody ever says what it is, and the game does not either.
   * s.town.sign: `rang` when the bell rang (0 not yet today), `still` until when nobody moves, `soon` when it rings, `half` [who, which pair of SIGNS.stopped] it cuts short; `bowl` how far she has got with what she says, `set` how many bowls stand there,
   * `next` when she goes on, `by` when somebody may speak to her again and `said` how often they have, `back` when she comes out again, `woof` when somebody may say something about the dogs. */
  const SIGNS = WW.talks ? WW.talks.SIGNS : null, STANDS = [1, 2, 3, 4, 4, 4, 4, 4, 3, 4, 4, 4, 4, 4]; // how many bowls after each thing she says
  const apart1 = (o) => !!(o.his || o.tour || o.owes || o.sets || o.wash || o.eve || o.mark); // they have something of their own to do, and the rest of the crowd leaves them alone
  const deafTo = (o) => !!o && (o.job === 'agnes' || o.job === 'osbert' || o.job === 'hawise'); // Agnes hardly hears it, Osbert needs no telling, and Hawise only goes on wringing
  const stopped = (s, o) => s.time < s.town.sign.still && o.mode === 'walk' && !o.wild && !deafTo(o) && !beast(s.player);
  function stand1(s, o) { o.speed = 0; o.talk = 0; if (!o.eve) o.gaze = 0; }
  /* The bell of an ordinary day. Rung from here or by anybody else, everybody stops for one breath. If two talk near him it rings into what one of them is saying, and the other half comes afterwards as if nothing had been. */
  function curfew(s) {
    const G = s.town, B = G.sign, N = T.sign; if (s.mode !== 'day') return; if (s.fx.some((f) => f.k === 'bell')) toll1(s);
    if (B.rang) { if (B.half && s.time > B.still + 0.3) { const o = s.people.find((v) => v.id === B.half[0]); if (o && !s.talk && audible(s, o, T.talk.hear)) tell(s, o, SIGNS.stopped[B.half[1] * 2 + 1]); B.half = null; } return; }
    if (B.soon) { if (s.time >= B.soon) { const S = geo.world.spots.church || s.player; emit(s, 'bell', { n: 0, x: S.x, y: S.y, z: 500 }); toll1(s); } return; } if (s.time < N.bell) return; if (s.talk || !SIGNS || s.time > N.bell + 25) { B.soon = s.time; return; }
    if (s.frame % 10) return; const c = company(s).find((q) => q.who.length > 1 && q.who.every((o) => o.mode === 'walk' && !(o.quiet > s.time) && !s.said.some((v) => v.id === o.id))); if (!c) return; const k = (luck(s) * (SIGNS.stopped.length >> 1)) | 0, o = c.who[0]; G.chat = null; B.half = [o.id, k]; B.soon = s.time + tell(s, o, SIGNS.stopped[k * 2]) * 0.8;
  }
  function toll1(s) { const B = s.town.sign; B.rang = s.time; B.still = s.time + T.sign.breath; s.said = s.said.filter((v) => { const o = s.people.find((q) => q.id === v.id); return !o || !stopped(s, o); }); }
  /* The house where three live and four bowls are set: in the village, the nearest to his own, with a woman who has two others and says of nobody that he is away. The bench stands beside her door. */
  function bowlPlace(P) {
    const F = P.folk, H = P.his; let b = null, bd = 1e9; for (const h of F.houses) {
      if (!h.village || h.folk.length !== 3 || h.kids.length || h.placed || h.paid) continue; const l = h.folk.map((id) => F.at(id)), w = l.find((f) => f.sex === 'f' && f.age > 29 && f.age < 58), two = l.filter((f) => f !== w), d = P.doors.find((q) => q.i === h.door); if (!w || !d || l.some((f) => f.trade)) continue; const e = hypot(d.dx - H.x, d.dy - H.y); if (e > bd) continue;
      const c = cos(d.out), n = sin(d.out), at = (f, v) => [d.dx + c * f - n * v, d.dy + n * f + c * v]; for (const v of [-68, 68, -84, 84]) { const [x, y] = at(12, v), g = at(36, v); if (![-26, -13, 0, 13, 26].every((u) => geo.clear(...at(13, v + u), 6, 0, 60)) || !geo.free(g[0], g[1])) continue; const i = two.findIndex((f) => f.sex === 'm'); b = { id: w.id, door: d.i, e: d.e, x, y, a: d.out + PI / 2, stand: [g[0], g[1], d.out + PI], one: two[max(0, i)].first, two: two[i === 0 ? 1 : 0].first }; bd = e; break; }
    } return b;
  }
  /* One of the three is dead, hurt or missing: then there is no table to set, and she is only somebody of that house. */
  const mourns = (s) => plan().folk.of(plan().bowls.door).some((id) => lostTo(s, id));
  function bowls(s) {
    const P = plan(), Q = P.bowls, B = s.town.sign, N = T.sign, p = s.player; if (!Q || s.mode !== 'day' || !SIGNS) return; const d = hypot(p.x - Q.x, p.y - Q.y), o = s.people.find((v) => v.id === Q.id && v.sets);
    if (!o) {
      if (d > N.near || s.time < B.back || s.frame % 20 || mourns(s) || wary(s, Q.e) || s.people.some((v) => v.id === Q.id)) return; const f = folkOf(Q.id), v = figure(s, f, 'walker'), far = unseen(s, Q.stand[0], Q.stand[1]), D = P.doors[Q.door]; wear(s, v, f); set(v, far ? Q.stand[0] : D.x, far ? Q.stand[1] : D.y); Object.assign(v, { sets: 1, plan: 'bowls', heading: far ? Q.stand[2] : D.out, door: D.i, carry: null }); s.people.push(v);
      if (!far) emit(s, 'door', { x: D.dx, y: D.dy, z: 40, h: D.h, open: true }); return;
    }
    if (o.hp <= 0 || o.maim > 0) return; if (o.mode === 'in' || d > N.near + 300) { s.people = s.people.filter((v) => v !== o); B.back = o.mode === 'in' ? s.time + N.back : 0; return; } if (o.mode !== 'walk') return;
    if (o.plan !== 'bowls') { clean(o); Object.assign(o, { plan: 'bowls', there: 0, fear: null, carry: null, job: 'walker' }); } if (!o.there || s.talk || s.time < B.still || near1(o) || mourns(s) || !audible(s, o, N.hear)) return;
    if (B.bowl < SIGNS.bowls.length) { if (s.time < B.next) return; const k = B.bowl++, t = tell(s, o, SIGNS.bowls[k].replace('{One}', Q.one).replace('{Two}', Q.two)); B.set = STANDS[k]; o.arm = STANDS[k] !== STANDS[k - 1] ? s.time + 0.9 : 0; B.next = s.time + t + N.gap[k === 4 || k > 6 ? 1 : 0]; B.by = s.time + t + 3; return; }
    if (B.said < 4 && s.time > B.by && s.frame % 20 === 0) { const v = s.people.find((q) => q !== o && !apart1(q) && !q.lead && !q.train && hypot(q.x - o.x, q.y - o.y) < 160 && audible(s, q, T.talk.hear) && !hushed(q) && !s.said.some((w) => w.id === q.id)); if (v) { tell(s, v, fresh(s, SIGNS.others)); B.said++; B.by = s.time + N.by[0] + luck(s) * (N.by[1] - N.by[0]); } }
  }
  function sets(s, o, dt) {
    const g = plan().bowls.stand; if (!o.there) { o.act = 'walk'; const near = onSpot(s, g) ? 46 : 9; if (hypot(g[0] - o.x, g[1] - o.y) > near) { const r = go(s, o, g[0], g[1], K.walk * 0.8, dt, near); if (r <= 0) { if (r < 0) o.path = null; jam(s, o, dt); return; } } o.there = 1; } else if (hypot(g[0] - o.x, g[1] - o.y) > (onSpot(s, g) ? 60 : 30)) o.there = 0; o.speed = 0; o.talk = 0; o.act = o.arm > s.time ? 'buy' : 'wait'; face(o, g[2], dt, 6);
  }
  /* A closed carriage: a dog that is near goes under a cart that is not on a crossing, flat on its belly, and the cart stands as long as it lies there. With no cart near it lies down where it is. o.cart is whose cart, o.dread until when it does not do so again. */
  function cowed(s, o) {
    const N = T.sign, box = s.carts.find((c) => c.kind === 'carriage' && hypot(c.x - o.x, c.y - o.y) < (o.mode === 'under' ? N.off : N.dog));
    if (o.mode !== 'under') { if (!box || beast(s.player) || o.mode !== 'idle' || o.dread > s.time) return false; let b = null, bd = N.cart; for (const c of s.carts) { if (c.kind === 'carriage' || !c.way || c.loose || c.fright > 0 || c.driver === false || c.rest > s.time || c.node >= 0) continue; const e = hypot(c.x - o.x, c.y - o.y); if (e < bd) { bd = e; b = c; } } o.mode = 'under'; o.t = 0; o.cart = b ? b.key : 0; o.goal = null; }
    const c = o.cart ? s.carts.find((q) => q.key === o.cart) : null; if (!box || beast(s.player) || o.t > N.under || (o.cart && (!c || c.fright > 0 || c.loose))) {
      if (c && !(c.fright > 0) && !c.loose) { if (!o.goal) { const q = geo.push(o.x, o.y, o.r, 0, 20); o.goal = [q.x, q.y]; } const x = o.goal[0] - o.x, y = o.goal[1] - o.y, e = hypot(x, y), v = beast(s.player) ? 270 : 75; if (e > 2) { c.dogs = s.time + 0.3; o.act = 'sniff'; o.speed = min(v, e / DT); o.heading = atan2(y, x); o.x += cos(o.heading) * o.speed * DT; o.y += sin(o.heading) * o.speed * DT; return true; } } // out again as it came in
      o.goal = null; o.mode = 'idle'; o.act = 'sniff'; o.stay = 1.5; o.t = 0; o.dread = s.time + 25; o.speed = 0; if (c) { c.rest = s.time + 40; const q = geo.push(o.x, o.y, o.r, 0, 20); set(o, q.x, q.y); } return true; }
    if (!c) { o.speed = 0; o.act = 'lie'; return true; } c.dogs = s.time + 0.3; const k = o.id % 3 - 1, x = c.x + cos(c.a) * k * 20 - sin(c.a) * k * 6, y = c.y + sin(c.a) * k * 20 + cos(c.a) * k * 6, e = hypot(x - o.x, y - o.y); if (e < 3) { o.speed = 0; o.act = 'lie'; if (s.time > s.town.sign.woof && SIGNS && !s.talk) { const v = s.people.find((q) => !apart1(q) && /carter|porter/.test(q.kind || '') && hypot(q.x - o.x, q.y - o.y) < 240 && audible(s, q, T.talk.hear) && s.time >= s.town.sign.still); if (v) { s.town.sign.woof = s.time + N.woof; tell(s, v, fresh(s, SIGNS.dogs)); } } return true; }
    if (hypot(c.x - o.x, c.y - o.y) > 82) { o.act = 'run'; move(s, o, x, y, 270, DT); } else { o.act = 'sniff'; o.speed = min(75, e / DT); o.heading = atan2(y - o.y, x - o.x); o.x += cos(o.heading) * o.speed * DT; o.y += sin(o.heading) * o.speed * DT; } return true; // the last bit flat under the bed, where nothing else fits
  }

  // ==== Hawise by the river =======================================================
  /* She washes on the bank outside the wall, by day and alone. A shirt and a coat on the line, breeches on the bush: they are for him, and behind the bush is where he wakes (plan().wash.wake). She does not run from the wolf and does not cry out. She lets go of the cloth and looks at him until he has gone. Nobody says why.
   * s.town.wash: `met` whether he has spoken to her, `shirt` whether the clothes still hang there. On her: `i` what she is at, `there` whether she has got to it, `next` when she says something to herself. */
  const had1 = (G, o) => (G.told[o.id] || []).some((id) => /^hawise-(line|owe|bucket)$/.test(id)); // she has told him once that they are for him
  const WASH = WW.talks ? WW.talks.HAWISE : null, ROUNDS = ['scrub', 'wring', 'hang'], HANDS = { scrub: 'work', wring: 'spin', hang: 'preach' };
  function washPlace(P) {
    const w = geo.world, L = WW.LAND; if (!L || !L.QUAY || !w.water) return null; const y = L.QUAY - 110; let edge = L.QUAY + 2; while (w.ground(5700, edge) > w.water(5700, edge) && edge < L.QUAY + 200) edge += 2; // where the bank goes under
    for (const x of [5820, 5790, 5760, 5850, 5730, 5700, 5670, 5640, 5610, 5880, 5580, 5550]) { let ok = true; for (let u = -170; ok && u <= 230; u += 20) for (let v = -50; ok && v <= 110; v += 20) ok = geo.clear(x + u, y + v, 14, 0, 60); if (!ok) continue;
      return { x, y, edge, a: 0, scrub: [x - 70, edge - 24, PI / 2], wring: [x - 70, edge - 40, PI], hang: [x - 70, y + 16, -PI / 2], line: [x - 130, y, x + 118, y - 8], clothes: [x + 84, y + 8], bush: [x + 160, y - 4], wake: [x + 206, y - 14, PI], top: w.ground(x - 70, edge) + 30, e: streetAt(P, x, y).i }; } return null;
  }
  function river(s, jump) {
    const Q = plan().wash, N = T.wash, p = s.player; if (!Q || !WASH || s.mode !== 'day') return; const d = hypot(p.x - Q.x, p.y - Q.y), o = s.people.find((v) => v.wash);
    if (!o) { if (d > N.near || !(jump || s.time < 1 || (s.frame % 20 === 0 && unseen(s, Q.scrub[0], Q.scrub[1]))) || lostTo(s, WW.names.STORY.hawise.id)) return; const f = WW.names.STORY.hawise, v = figure(s, f, 'hawise'); set(v, Q.scrub[0], Q.scrub[1]); v.z = v.pz = geo.world.ground(v.x, v.y); Object.assign(v, { wash: 1, plan: 'wash', heading: Q.scrub[2], i: 0, there: 1, act: 'work', carry: null, next: s.time + 4 }); s.people.push(v); return; }
    if (d > N.off && o.hp > 0) { s.people = s.people.filter((v) => v !== o); return; } if (o.hp > 0 && !(o.maim > 0) && o.mode === 'walk' && o.plan !== 'wash') { clean(o); Object.assign(o, { plan: 'wash', job: 'hawise', there: 0, fear: null, carry: null }); }
  }
  function washes(s, o, dt, d) {
    const Q = plan().wash, N = T.wash, p = s.player, what = ROUNDS[o.i % 3], g = Q[what]; o.talk = o.spoke > s.time ? 1 : 0; o.knows = 0;
    if (beast(p) && d < N.wolf && geo.sees(o.x, o.y, o.z + 58, p.x, p.y, p.z + 40)) { o.speed = 0; o.act = 'wait'; o.gaze = 0; o.t = 0; face(o, atan2(p.y - o.y, p.x - o.x), dt, 3); return; }
    const on = onSpot(s, g) ? 38 : 0; if (hypot(g[0] - o.x, g[1] - o.y) > (o.there ? 24 : 8) + on) { o.there = 0; o.act = 'walk'; if (go(s, o, g[0], g[1], K.walk * 0.85, dt, 8 + on) <= 0) jam(s, o, dt); return; }
    if (!o.there) { o.there = 1; o.t = 0; o.stuck = 0; o.stay = what === 'scrub' ? N.scrub[0] + luck(s) * (N.scrub[1] - N.scrub[0]) : N[what]; } o.speed = 0; o.act = HANDS[what]; face(o, g[2], dt, 4);
    if (s.time > o.next && !s.talk && audible(s, o, T.talk.hear)) o.next = s.time + tell(s, o, fresh(s, WASH[what])) + N.gap[0] + luck(s) * (N.gap[1] - N.gap[0]); if (o.t > (o.stay || N.scrub[1])) { o.i++; o.there = 0; o.t = 0; }
  }
  /* The clothes. Whoever is asked something is asked first. */
  function takes(s, inp) {
    const Q = plan().wash, G = s.town.wash, p = s.player; if (!Q || !WASH || !G.shirt || s.talk || s.tip || s.mode !== 'day' || p.form !== 'man' || p.state === 'change' || s.over || hypot(p.x - Q.clothes[0], p.y - Q.clothes[1]) > T.wash.reach) return; if (!(inp && inp.use && !s.prev.use)) { s.tip = { key: 'E', text: 'Take the clothes', act: 'clothes' }; return; }
    G.shirt = 0; const o = s.people.find((v) => v.wash); if (o && audible(s, o, T.talk.hear)) { o.next = s.time + 12; tell(s, o, fresh(s, WASH.taken)); }
  }

  // ==== Carts =====================================================================
  /* They run on fixed lines through the streets: wide streets have a lane each way, narrow ones are one-way, and every turn has been tried
   * out against the houses before anybody drives it. A lane is street * 2, plus 1 when it goes from a to b. */
  function rails(P) {
    const w = geo.world, lanes = (P.lanes = []), use = P.edges.filter((E) => !E.wild && E.w >= 112), deg = P.of.map(() => 0); let list = use.slice(); for (;;) { deg.fill(0); for (const E of list) { deg[E.a]++; deg[E.b]++; } const n = list.filter((E) => deg[E.a] > 1 && deg[E.b] > 1); if (n.length === list.length) break; list = n; }
    // Point the narrow streets so that there is always a way on and round again
    const dir = new Map(), depth = new Map(), of = P.of.map(() => []); for (const E of list) { of[E.a].push(E); of[E.b].push(E); } const walk = (n, d) => { depth.set(n, d); for (const E of of[n]) { if (dir.has(E.i)) continue; const m = E.a === n ? E.b : E.a; dir.set(E.i, m === E.b ? 1 : 0); if (!depth.has(m)) walk(m, d + 1); } }; if (list.length) walk(list[0].a, 0);
    const lane = (E, f) => { const k = f ? 1 : -1, off = E.w >= T.wide ? min(50, E.w * 0.2) * k : 0, sx = f ? E.ax : E.bx, sy = f ? E.ay : E.by; lanes[E.i * 2 + f] = { id: E.i * 2 + f, e: E.i, from: f ? E.a : E.b, to: f ? E.b : E.a, L: E.L, x: sx + E.nx * off, y: sy + E.ny * off, ux: E.ux * k, uy: E.uy * k, h: f ? E.h : wrap(E.h + PI), busy: E.busy, turns: [] }; }; for (const E of list) if (E.w >= T.wide) { lane(E, 0); lane(E, 1); } else lane(E, dir.get(E.i));
    for (const A of lanes) if (A) for (const B of lanes) if (B && B.from === A.to && B.e !== A.e) { const q = turning(A, B); if (q) A.turns.push(q); }
    for (;;) { let cut = false; for (const A of lanes) if (A && !A.turns.length) { lanes[A.id] = null; cut = true; } if (!cut) break; for (const A of lanes) if (A) A.turns = A.turns.filter((q) => lanes[q.to]); } P.drive = lanes.filter(Boolean);
  }
  function turning(A, B) { const straight = abs(wrap(B.h - A.h)) < 0.5; for (const r of straight ? [90, 130] : [110, 135, 160, 190, 225, 265]) for (const k of straight ? [0.36] : [0.55, 0.66]) { const x0 = A.x + A.ux * (A.L - r), y0 = A.y + A.uy * (A.L - r), x3 = B.x + B.ux * r, y3 = B.y + B.uy * r, D = straight ? hypot(x3 - x0, y3 - y0) * k : r * k * 1.05, x1 = x0 + A.ux * D, y1 = y0 + A.uy * D, x2 = x3 - B.ux * D, y2 = y3 - B.uy * D, pts = [], N = 22; let L = 0; for (let i = 0; i <= N; i++) { const t = i / N, q = 1 - t, a = q * q * q, b = 3 * q * q * t, c = 3 * q * t * t, d = t * t * t, x = a * x0 + b * x1 + c * x2 + d * x3, y = a * y0 + b * y1 + c * y2 + d * y3; if (i) L += hypot(x - pts[i - 1][0], y - pts[i - 1][1]); pts.push([x, y, L]); } const t = { to: B.id, cut: r, L, pts }; if (sweep(A, B, t)) return t; } return null; }
  /* Drive it once without anybody watching: does the bed or the horse touch anything? */
  function sweep(A, B, t) { const c = { way: [A.id, B.id], d: A.L - t.cut - 40, a: A.h }, T0 = [t], end = A.L - t.cut + t.L + T.tail + 20; const L = [A, B]; place(c, c.d, L, T0); for (; c.d < end; c.d += 9) { pose(c, L, T0); if (touches(c.x, c.y, c.a, 59, 30) || touches(c.hx, c.hy, c.ha, 37, 14)) return false; } return true; }
  function touches(x, y, a, hw, hd) { const c = cos(a), n = sin(a), R = hypot(hw, hd); for (const p of geo.near(x, y, R)) { if (p.key || p.peak <= geo.STEP || p.base > 95 || p.thin) continue; const dx = p.x - x, dy = p.y - y, u = dx * c + dy * n, v = dy * c - dx * n; if (p.round) { if (hypot(max(0, abs(u) - hw), max(0, abs(v) - hd)) < p.hw) return true; continue; } const cc = abs(c * p.c + n * p.s), ss = abs(c * p.s - n * p.c), pu = dx * p.c + dy * p.s, pv = dy * p.c - dx * p.s; if (abs(u) < hw + p.hw * cc + p.hd * ss && abs(v) < hd + p.hw * ss + p.hd * cc && abs(pu) < p.hw + hw * cc + hd * ss && abs(pv) < p.hd + hw * ss + hd * cc) return true; } return false; }
  /* Where the line is, d along it from the start of its first lane. Sets AX, AY, AH and whether that is in a turn. */
  let AX = 0, AY = 0, AH = 0, inTurn = false;
  function at(c, d, L, Q) {
    let lo = 0; const n = c.way.length; for (let i = 0; i < n; i++) { const l = L ? L[i] : plan().lanes[c.way[i]], q = i < n - 1 ? (Q ? Q[i] : turnOf(l, c.way[i + 1])) : null, end = q ? l.L - q.cut : l.L, run = end - lo; if (d <= run || !q) { const t = lo + d; AX = l.x + l.ux * t; AY = l.y + l.uy * t; AH = l.h; inTurn = false; return; } d -= run; if (d <= q.L) { const p = q.pts; let k = 1; while (k < p.length - 1 && p[k][2] < d) k++; const a = p[k - 1], b = p[k], t = (d - a[2]) / (b[2] - a[2] || 1); AX = lerp(a[0], b[0], t); AY = lerp(a[1], b[1], t); AH = atan2(b[1] - a[1], b[0] - a[0]); inTurn = true; return; } d -= q.L; lo = q.cut; }
  }
  const turnOf = (l, to) => { for (const q of l.turns) if (q.to === to) return q; return l.turns[0]; };
  /* The horse is on the line; the bed swings from the shafts and its wheels only roll. */
  function pose(c, L, Q) { at(c, c.d, L, Q); const x = AX, y = AY; at(c, c.d - T.hitch, L, Q); const hx = AX, hy = AY; c.ha = atan2(y - hy, x - hx); c.hx = hx + cos(c.ha) * T.hitch; c.hy = hy + sin(c.ha) * T.hitch; const ax = c.x - cos(c.a) * (T.axle - T.bed), ay = c.y - sin(c.a) * (T.axle - T.bed); c.a = atan2(hy - ay, hx - ax); c.x = hx - cos(c.a) * T.bed; c.y = hy - sin(c.a) * T.bed; }
  function place(c, d, L, Q) { c.d = d; at(c, d - T.hitch - T.bed, L, Q); c.x = AX; c.y = AY; c.a = c.ha = AH; pose(c, L, Q); c.px = c.x; c.py = c.y; c.pa = c.a; }
  function onward(s, c) { const P = plan(), p = s.player; while (c.way.length < 4) { const l = P.lanes[c.way[c.way.length - 1]]; let sum = 0, r = 0, n = l.turns[0].to; for (let pass = 0; pass < 2; pass++) { if (pass) r = rnd(s) * sum; for (const q of l.turns) { const B = P.lanes[q.to], x = B.x + B.ux * B.L, y = B.y + B.uy * B.L, v = B.busy * (max(abs(x - p.x), abs(y - p.y)) > T.ring ? 0.12 : 1) * (c.way.includes(B.id) ? 0.2 : 1) * (s.carts.some((o) => o.dead && (o.way[0] === B.id || o.old && o.edge === B.e)) ? 0.01 : 1); if (pass) { r -= v; if (r <= 0) { n = q.to; break; } } else sum += v; } } c.way.push(n); } }
  function putCart(s, c, first, far) { const P = plan(), p = s.player; if (!P.drive.length) return false; for (let n = 0; n < 12; n++) { const l = pick(s, P.drive), t = between(s, 260, l.L - 330), x = l.x + l.ux * t, y = l.y + l.uy * t, q = max(abs(x - p.x), abs(y - p.y)); if (rnd(s) > l.busy / 2.7 + 0.25 || l.L < 700 || (!far && q > T.ring + 200) || hypot(x - p.x, y - p.y) < 320 || !(first ? awayFrom : unseen)(s, x, y)) continue; if (s.carts.some((o) => o !== c && o.way && hypot(o.x - x, o.y - y) < 420)) continue; c.way = [l.id]; onward(s, c); c.v = 0; c.vx = c.vy = 0; c.node = -1; c.loose = null; c.fright = 0; c.wait = 0; reins(s, c); c.alone = c.scent = c.nag = c.block = 0; place(c, t); c.edge = l.e; c.to = l.to; return true; } return false; }
  /* Up on the board: the man whose cart it is, or somebody else if he is dead, hurt or still about. */
  /* Whose horse the wolf has killed in the night drives nobody else's the day after: he comes back to her. */
  const bereft = (s, id) => s.mode === 'day' && Array.isArray(s.nags) && s.nags.some((q) => q && q.man === id);
  function reins(s, c) { const P = plan(); c.driver = false; if (P.folk && !(c.man && !bereft(s, c.man) && free(s, c.man, null, true))) { const l = P.by[c.who], n = c.look; for (let i = 0; i < l.length; i++) { const f = folkOf(l[(n + i) % l.length]); if (!bereft(s, f.id) && free(s, f.id, null)) { c.man = f.id; c.look = f.look; break; } } } c.driver = true; }
  function newCarts(s) { for (let i = 0; i < C.carts[s.mode]; i++) { const kind = i % 5 === 3 ? 'carriage' : 'cart', c = { key: 1000 + i, kind, edge: 0, to: 0, off: 0, x: 0, y: 0, a: 0, vx: 0, vy: 0, v: 0, load: i % 3 === 1 ? 1 : [0, 2, 3, 2][i % 4], look: (i * 7919 + s.seed * 131) % 1000000, who: 'carter', driver: true, alone: 0, scent: 0, fright: 0, way: null, d: 0, node: -1, wait: 0, hx: 0, hy: 0, ha: 0, rear: 0, loose: null, tame: 0 }; if (putCart(s, c, true) || putCart(s, c, true) || (s.player.x < WW.LAND.WEST && putCart(s, c, true, true))) s.carts.push(c); /* out in the village there is no street near enough: then anywhere in the town */ } }

  /* A way for one carriage, from near one place to near another: { way, d, L }, the lanes, where on the first it begins and how long all of it is; or null. */
  function road(a, b, r) {
    const P = plan(), l = P.lanes, off = (q, k) => { const t = clamp((q.x - k.x) * k.ux + (q.y - k.y) * k.uy, 300, k.L - 300); return [hypot(k.x + k.ux * t - q.x, k.y + k.uy * t - q.y), t, k.id]; }, near1 = (q) => P.drive.filter((k) => k.L > 700).map((k) => off(q, k)).sort((u, v) => u[0] - v[0]), end = near1(b)[0]; if (!end) return null; let best = null;
    for (const [, d, id] of near1(a).filter((q) => q[0] < r)) {
      const D = new Map([[id, 0]]), from = new Map(), open = [id]; while (open.length) { open.sort((u, v) => D.get(u) - D.get(v)); const u = open.shift(); if (u === end[2]) break; for (const q of l[u].turns) { const e = D.get(u) + l[u].L; if (!D.has(q.to) || e < D.get(q.to)) { D.set(q.to, e); from.set(q.to, u); if (!open.includes(q.to)) open.push(q.to); } } }
      if (id === end[2] || !D.has(end[2])) continue; const way = [end[2]]; while (way[0] !== id) way.unshift(from.get(way[0])); let L = -d, lo = 0; for (let i = 0; i < way.length - 1; i++) { const q = turnOf(l[way[i]], way[i + 1]); L += l[way[i]].L - q.cut - lo + q.L; lo = q.cut; } L += end[1] - lo; if (!best || L < best.L) best = { way, d, L };
    } return best;
  }
  const roadAt = (R, d) => { at({ way: R.way }, R.d + d); return [AX, AY, AH]; };
  /* Somebody on foot leads it (c.led is his number): it goes and stands as he does. c.done is how far it has come on that road. */
  function convoy(s, R, id) { const c = { key: 1900, kind: 'carriage', edge: 0, to: 0, off: 0, x: 0, y: 0, a: 0, vx: 0, vy: 0, v: 0, load: 0, look: 337, who: 'carter', driver: false, alone: 0, scent: 0, fright: 0, way: R.way.slice(), d: 0, node: -1, wait: 0, hx: 0, hy: 0, ha: 0, rear: 0, loose: null, tame: 0, led: id, done: 0 }; onward(s, c); place(c, R.d); c.edge = plan().lanes[c.way[0]].e; c.to = plan().lanes[c.way[0]].to; s.carts = s.carts.filter((o) => o.key !== c.key).concat(c); return c; }

  /* A cart is solid: the bed, and the horse in front of it. So is a barrow. */
  const barrows = []; let BENCH = null, BUSH = null, PLANK = null;
  function parts(s) {
    const want = s.carts.length * 2, M = geo.moving; if (M.length < want || M.town !== s.carts || (want && M[0].key !== s.carts[0].key)) { geo.moving = []; geo.moving.town = s.carts; for (const c of s.carts) geo.moving.push(geo.part({ kind: 'cart', key: c.key, hw: 56, hd: 27, top: c.kind === 'carriage' ? 94 : 46, low: true, soft: hay(c), climb: false }), geo.part({ kind: 'horse', key: c.key, hw: 34, hd: 11, top: 62, low: true, climb: false })); }
    s.carts.forEach((c, i) => { const b = geo.moving[i * 2], h = geo.moving[i * 2 + 1], l = c.loose; if (c.hx === undefined) { c.hx = c.x + cos(c.a) * 104; c.hy = c.y + sin(c.a) * 104; c.ha = c.a; } b.x = c.x; b.y = c.y; b.a = c.a; const w = c.dead ? c.lies : l ? [l.x, l.y, l.a] : [c.hx, c.hy, c.ha]; h.x = w[0]; h.y = w[1]; h.a = w[2]; h.top = c.dead ? 24 : 62; h.hd = c.dead ? 15 : 11; b.vx = h.vx = c.vx; b.vy = h.vy = c.vy; geo.turn(b); geo.turn(h); });
    haycarts(s); let n = 0; const add = (x, y, a) => { let b = barrows[n]; if (!b) b = barrows[n] = geo.part({ kind: 'barrow', key: 2000 + n, hw: 20, hd: 13, top: 30, low: true, climb: false }); n++; b.x = x; b.y = y; b.a = a; geo.turn(b); geo.moving[want + n - 1] = b; }; const p = s.player; for (const o of s.people) if (o.carry === 'barrow' && alive(o) && abs(o.x - p.x) < 1600 && abs(o.y - p.y) < 1600) add(o.x + cos(o.heading) * 36, o.y + sin(o.heading) * 36, o.heading); for (const l of s.litter) if (l.kind === 'barrow') add(l.x, l.y, l.a); const Q = s.mode === 'day' && !s.lane && plan().bowls; if (Q) { if (!BENCH) BENCH = geo.part({ kind: 'bench', key: 1999, hw: 27, hd: 7, top: 17, low: true, climb: false }); BENCH.x = Q.x; BENCH.y = Q.y; BENCH.a = Q.a; geo.turn(BENCH); geo.moving[want + n++] = BENCH; } const R = !s.lane && plan().wash; if (R && hypot(R.x - p.x, R.y - p.y) < 1200) { if (!BUSH) { BUSH = geo.part({ kind: 'bush', key: 1998, hw: 22, round: true, top: 36, low: true, climb: false }); PLANK = geo.part({ kind: 'bench', key: 1997, hw: 27, hd: 8, base: -80, top: R.top, low: true, climb: false }); } BUSH.x = R.bush[0]; BUSH.y = R.bush[1]; PLANK.x = R.scrub[0]; PLANK.y = R.edge; PLANK.a = 0; for (const b of [BUSH, PLANK]) { geo.turn(b); geo.moving[want + n++] = b; } } geo.moving.length = want + n;
  }
  const boxed = (x, y, bx, by, a, hw, hd) => { const c = cos(a), n = sin(a), dx = x - bx, dy = y - by; return abs(dx * c + dy * n) < hw && abs(dy * c - dx * n) < hd; };
  function drive(s, c) {
    const P = plan(), p = s.player, wolf = beast(p) && !p.hidden, dx = p.x - c.hx, dy = p.y - c.hy, pd = min(hypot(dx, dy), hypot(p.x - c.x, p.y - c.y)), up = p.on === c.key; if (!c.way) return; const was = c.a, rears = c.rears > s.time; if (c.dead) { c.v = c.vx = c.vy = 0; return; }
    // Fright: away from the wolf, never into it. The one on its back frightens it too, until it tires
    // A horse has eyes at the sides but not behind: come up slowly from the back, or drop into the hay, and for a moment nobody on the cart knows
    const blind = abs(wrap(atan2(dy, dx) - c.ha)) > 2.2, quiet = p.speed < WW.knack(s, 'paws', C.instincts.paws.horse, 130) || p.crouch > 0.5; c.scent = clamp(c.scent + (wolf && p.z < 160 && pd < 270 ? (up ? (hay(c) ? 1.5 : 9) : blind ? (quiet ? 0.45 : 2.2) : pd < 130 ? 12 : 5) : -0.6) * DT, 0, 1);
    if (c.driver === false && !c.led) { c.alone += DT; if (c.fright <= 0 && !c.loose && pd > 500 && ((c.alone > 20 && unseen(s, c.x, c.y)) || c.alone > 80)) { reins(s, c); c.alone = 0; } }
    c.tame = max(0, c.tame - DT); if (wolf && c.scent >= 1 && p.z < 160 && ((pd < 270 && !up) || (up && c.tame <= 0)) && !(up && c.fright > 0)) { if (c.fright <= 0) { emit(s, 'neigh', { x: c.hx, y: c.hy, z: 70, key: c.key }); news(s, 'horse', c.x, c.y); if (!up && !c.loose && pd < 170 && rnd(s) < 0.35) c.loose = { x: c.hx, y: c.hy, a: c.ha, d: 0, v: 60, back: 0 }; } c.fright = up ? 7 : 3; if (up) c.tame = 25; if (up || c.loose || pd < 150) jumpOff(s, c); } c.fright = max(0, c.fright - DT);
    c.stall = c.fright > 0 && c.v < 8 && !c.loose ? (c.stall || 0) + DT : 0; if (c.stall > 0.8 && c.rear < 0.1) { c.loose = { x: c.hx, y: c.hy, a: c.ha, d: 0, v: 60, back: 0 }; jumpOff(s, c); } // nowhere to go with the cart: it tears itself out of the shafts
    if (c.loose) { if (!rears) runaway(s, c, pd, wolf); c.v = 0; c.vx = c.vy = 0; return; }
    const ahead = abs(wrap(atan2(dy, dx) - c.ha)) < 0.75 && pd < 270 && !up, bolt = c.fright > 0; at(c, c.d); let v = bolt ? (inTurn ? T.bend : T.bolt) : c.led ? WW.marks.pace(s, c) : c.driver === false || c.dogs > s.time ? 0 : T.cart[c.kind] || 72; const slowT = inTurn ? 0.8 : 1; if (!bolt) v *= slowT; let stop = false, creep = false; c.rear = clamp(c.rear + (rears || bolt && ahead && wolf ? 4 : -3) * DT, 0, 1); if (rears || bolt && ahead && wolf) { v = 0; }
    const brake = 170, look = 60 + (c.v * c.v) / (2 * brake), nose = c.d + T.nose, l0 = P.lanes[c.way[0]], q0 = turnOf(l0, c.way[1]), t0 = l0.L - q0.cut, limit = (gap) => { v = min(v, sqrt(2 * brake * max(0, gap))); };
    // The crossing is for one at a time, and only for one who can get off it again
    if (c.node < 0 && t0 - nose < look + 30) { const n = l0.to, busy = s.carts.some((o) => o !== c && (o.node === n || (o.way && o.way[0] === q0.to && hypot(o.x - (P.lanes[q0.to].x + P.lanes[q0.to].ux * q0.cut), o.y - (P.lanes[q0.to].y + P.lanes[q0.to].uy * q0.cut)) < (c.led && o.v > 70 ? 200 : 330)))); if (!busy && !(c.dogs > s.time)) c.node = n; else limit(t0 - nose - 8); } // a horse that is led never catches up with a cart that drives on
    let held = 0; for (const o of s.carts) { if (o === c || !o.way || abs(o.x - c.hx) > 480 || abs(o.y - c.hy) > 480) continue; for (let k = T.nose; k < look + 80; k += 18) { at(c, c.d + k); if (boxed(AX, AY, o.x, o.y, o.a, 56 + 24, 27 + 24) || (!o.loose && boxed(AX, AY, o.hx, o.hy, o.ha, 34 + 24, 11 + 30)) || (o.dead && boxed(AX, AY, ...o.lies, 34 + 24, 15 + 30))) { limit(k - T.nose - 26); if (o.dead && c.v < 5) held = 1; break; } } }
    c.block = held ? (c.block || 0) + DT : 0; if (c.block > T.block && !c.led && pd > 500 && unseen(s, c.x, c.y) && putCart(s, c)) return; // the way is shut by one that will never move: he has turned round, and nobody saw it
    if (bolt && c.v > 130) for (const o of hurts) { const dx = o.x - c.x, dy = o.y - c.y, ca = cos(c.a), sa = sin(c.a), f = dx * ca + dy * sa, l = dy * ca - dx * sa; if (o.mode === 'crawl' && o.z < 40 && f > 40 && f < 80 && abs(l) < 38) { o.mode = 'down'; o.t = 0; o.kx = -sa * sign(l || 1) * 200; o.ky = ca * sign(l || 1) * 200; emit(s, 'bump', { x: o.x, y: o.y, z: 20 }); } }
    if (abs(c.hx - p.x) < 1800 && abs(c.hy - p.y) < 1800) { const range = 26 + look * 0.8, R = 1 + Math.ceil((range + 40) / CELL), cx = floor(c.hx / CELL), cy = floor(c.hy / CELL); for (let j = max(0, cy - R); j <= min(gh - 1, cy + R); j++) for (let i = max(0, cx - R); i <= min(gw - 1, cx + R); i++) for (let n = head[j * gw + i]; n >= 0; n = link[n]) { const o = ents[n]; if (abs(o.z) > 40 || o.id === c.led || !inWay(c, o, range, 25)) continue; const ca = cos(c.ha), sa = sin(c.ha), f = (o.x - c.hx) * ca + (o.y - c.hy) * sa; if (f < 0) continue; if (bolt) { if (f < 48 && c.v > 130 && o.group === 'person' && o.mode !== 'down') { o.mode = 'down'; o.t = 0; o.stagger = 0; o.bumped = true; o.kx = -sa * sign(way || 1) * 200; o.ky = ca * sign(way || 1) * 200; spill(s, o); emit(s, 'bump', { x: o.x, y: o.y, z: 40 }); } } else { stop = true; limit(f - 62); } } if (!up && p.z < 40 && inWay(c, p, range, 34) && dx * cos(c.ha) + dy * sin(c.ha) > 0 && !bolt) { stop = true; limit(hypot(dx, dy) - 70); } }
    if (stop && c.v < 12) { c.wait += DT; if (c.wait > 1.6 && c.wait - DT <= 1.6) emit(s, 'whoa', { x: c.hx, y: c.hy, z: 80, key: c.key }); } else if (!stop) c.wait = max(0, c.wait - DT * 2); if (stop && c.wait > 3.2) { creep = true; v = max(v, 36); }
    c.v = max(0, c.v + clamp(v - c.v, -(bolt ? 420 : 260) * DT, (bolt ? 260 : 100) * DT)); c.d += c.v * DT; if (c.led) c.done += c.v * DT; const x = c.x, y = c.y; pose(c); c.vx = (c.x - x) / DT; c.vy = (c.y - y) / DT; c.edge = l0.e; c.to = l0.to;
    if (up && p.ground) { const da = wrap(c.a - was), rx = p.x - c.x, ry = p.y - c.y; p.x += rx * (cos(da) - 1) - ry * sin(da); p.y += rx * sin(da) + ry * (cos(da) - 1); p.heading = wrap(p.heading + da); } // it turns, and you with it
    if (c.d - T.tail > t0 + q0.L) { c.d -= t0 + q0.L - q0.cut; c.way.shift(); c.node = -1; onward(s, c); }
    if (c.v > 5 || creep) { shove(s, c); if (!up && p.form === 'man' && p.z < 30 && !c.loose) { const ca = cos(c.a), sa = sin(c.a), rx = p.x - c.x, ry = p.y - c.y, f = rx * ca + ry * sa, l = ry * ca - rx * sa, k = l < 0 ? -1 : 1; if (f > 40 && f < 156 && abs(l) < 28 + p.r) { p.x -= sa * k * 130 * DT; p.y += ca * k * 130 * DT; } } } // between horse and cart he would be carried along: out to the side
  }
  /* The horse in the shafts is somebody the wolf can strike: one of s.animals for each cart, always where the cart has her. While she lives the cart draws her (sunk) and hunt.js hears her heart there (cold). */
  const GONE = -20000; // where the cart looks for its horse when it has none any more: far off the map
  function nags(s) {
    const p = s.player, w = WW.wild; if (!w) return;
    for (const c of s.carts) {
      if (!c.way) continue; const id = -5000 - c.key; let o = s.animals.find((v) => v.id === id);
      if (c.dead) { if (!o) continue; o.t += DT; if (p.drag && p.drag.id === id) WW.moves.release(s); o.x = o.px = c.lies[0]; o.y = o.py = c.lies[1]; o.z = o.pz = geo.world.ground(o.x, o.y); o.heading = c.lies[2]; o.kx = o.ky = o.vz = 0; o.air = null; if (o.mode === 'gone') o.mode = 'dead'; /* nobody swallows a horse whole */ continue; }
      const l = c.loose, x = l ? l.x : c.hx, y = l ? l.y : c.hy, a = l ? l.a : c.ha; if (o && !c.nag) { s.animals = s.animals.filter((v) => v !== o); o = null; } if (!o) { o = w.horse(s, id, c.key % 4, x, y, a); o.sunk = o.cold = c.nag = 1; }
      o.x = o.px = x; o.y = o.py = y; o.z = o.pz = geo.world.ground(x, y); o.heading = a; o.kx = o.ky = o.stagger = 0; o.air = null; o.speed = c.v; if (!o.held && o.hp > 0) o.mode = 'graze'; const hit = o.hp < o.sore; o.sore = o.hp; if (!hit && !o.held) continue;
      if (o.call <= s.time) { w.neigh(s, o, x, y, c.key); news(s, 'horse', x, y); for (const q of s.people) if (q.mode === 'walk' && !apart1(q) && q.spoke < s.time - 4 && s.said.length < 4 && hypot(q.x - x, q.y - y) < 700 && audible(s, q, T.talk.hear)) { tell(s, q, fresh(s, NAG.hit)); break; } }
      c.fright = T.sore; c.tame = 25; c.rears = s.time + (o.held ? 0.1 : 0.7); jumpOff(s, c); if (o.hp <= 0) falls(s, c, o, x, y, a);
    }
  }
  /* She falls where she is. The cart stands there from now on, and everybody has to go round the two. */
  function falls(s, c, o, x, y, a) { c.dead = s.time; c.lies = [x, y, a]; c.v = c.vx = c.vy = c.fright = c.rear = 0; c.node = -1; c.loose = { x: GONE, y: GONE, a: 0, d: 0, v: 0, back: 0 }; o.sunk = o.cold = 0; o.x = x; o.y = y; o.heading = a; news(s, 'nag', x, y); if (WW.warn) WW.warn(s, x, y); }
  /* What the next day finds in the lanes: the horses that died in this night, each with its cart and the man whose it was. In plain numbers, for WW.keep. */
  const toll2 = (s) => s.carts.filter((c) => c.dead && !c.old).map((c) => ({ kind: c.kind, load: c.load, look: c.look, tone: c.key % 4, man: c.man || 0, at: [c.x, c.y, c.a].map(rnd2), lies: c.lies.map(rnd2), eaten: (s.animals.find((o) => o.id === -5000 - c.key) || {}).eaten || 0 })), rnd2 = (v) => Math.round(v * 100) / 100;
  /* And there they are, on the day after. */
  function remains(s) {
    if (s.mode !== 'day' || s.story || !Array.isArray(s.nags) || !WW.wild) return;
    s.nags.forEach((q, i) => {
      if (!q || ![].concat(q.at, q.lies).every(Number.isFinite)) return; const key = 1920 + i * 4 + (q.tone & 3), c = { key, kind: q.kind === 'carriage' ? 'carriage' : 'cart', edge: streetAt(plan(), q.lies[0], q.lies[1]).i, to: 0, off: 0, x: q.at[0], y: q.at[1], a: q.at[2], px: q.at[0], py: q.at[1], pa: q.at[2], vx: 0, vy: 0, v: 0, load: q.load, look: q.look, who: 'carter', man: q.man || undefined, driver: false, alone: 0, scent: 0, fright: 0, way: [-1], d: 0, node: -1, wait: 0, hx: q.lies[0], hy: q.lies[1], ha: q.lies[2], rear: 0, loose: { x: GONE, y: GONE, a: 0, d: 0, v: 0, back: 0 }, tame: 0, nag: 1, dead: 0.01, old: 1, lies: q.lies.slice() };
      s.carts = s.carts.concat(c); const o = WW.wild.horse(s, -5000 - key, q.tone & 3, ...q.lies); Object.assign(o, { hp: 0, mode: 'dead', eaten: q.eaten || 0, done: q.eaten >= 1 ? 1 : 0, found: 0, stash: 0 });
    });
  }
  /* By day, when the wolf is gone, he comes back to her and stands there. Without her there is no bread. */
  function weeps(s) {
    const p = s.player; if (s.mode !== 'day' || s.frame % 30 !== 7 && s.frame > 1) return;
    for (const c of s.carts) {
      if (!c.dead || !c.man || s.time - c.dead < T.weep && !c.old || reach(c, p) > T.ring || beast(p)) continue; const [x, y, a] = c.lies, own = -5000 - c.key; let o = s.people.find((q) => q.id === c.man); if (o && (o.hp <= 0 || o.maim > 0 || o.mode !== 'in' && o.mode !== 'gone') || !free(s, c.man, o, true)) continue; const f = folkOf(c.man); if (!f) continue;
      const k = [[-46, 4], [46, 4], [-46, -20], [46, -20], [0, 60]].map(([v, u]) => [x + cos(a) * u - sin(a) * v, y + sin(a) * u + cos(a) * v]).find((q) => geo.clear(q[0], q[1], 11, geo.world.ground(q[0], q[1]), 60)); if (!k || !(s.frame <= 1 ? awayFrom : unseen)(s, k[0], k[1])) continue;
      if (!o) { o = figure(s, f, 'walker'); s.people.push(o); } clean(o); wear(s, o, f); o.job = 'walker'; o.carry = null; o.fear = null; o.mode = 'walk'; set(o, k[0], k[1]); o.wake = own; o.heading = atan2(y - k[1], x - k[0]); hold(o, 'mourn', 1e9, o.heading);
    }
  }
  /* The driver lets go of the reins, jumps down on the far side and runs. */
  function jumpOff(s, c) {
    if (c.driver === false) return; const p = s.player; let o = s.people.find((q) => q.mode === 'in' && !q.wild && !q.inside && q.hp > 0); if (!o) { o = person(s); s.people.push(o); } c.driver = false; c.alone = 0;
    const ca = cos(c.ha), sa = sin(c.ha), k = (p.y - c.hy) * ca - (p.x - c.hx) * sa > 0 ? -1 : 1, q = geo.push(c.x + cos(c.a) * 44 - sin(c.a) * k * 42, c.y + sin(c.a) * 44 + cos(c.a) * k * 42, o.r, 0, o.tall); clean(o); become(s, o, ''); o.kind = c.who || 'carter'; o.look = c.look || 0; if (c.man) wear(s, o, folkOf(c.man)); set(o, q.x, q.y); o.mode = 'walk'; o.job = 'walker'; o.carry = undefined; o.fear = null; o.heading = c.a; onStreet(s, o, [p.x, p.y]); fright(s, o, 0, p.x, p.y); o.stay = 0.12; tell(s, o, fresh(s, WHOA));
  }
  /* Hay is soft to fall into and hides whoever lies still in it, on a cart too, wherever that goes. */
  const hay = (c) => c.load === 1 && c.kind === 'cart'; let hides = [], hidesOf = null, hidesIn = null;
  function haycarts(s) { const H = geo.world.hides; if (hidesOf !== s.carts || hidesIn !== H || hides.length && !H.includes(hides[0])) { for (let i = H.length; i--; ) if (H[i].cart) H.splice(i, 1); hidesOf = s.carts; hidesIn = H; hides = s.carts.filter(hay).flatMap((c) => [24, -24].map((u) => ({ x: c.x, y: c.y, r: 37, kind: 'hay', cart: c.key, u }))); H.push(...hides); } let n = 0; for (const c of s.carts) if (hay(c)) for (let i = 0; i < 2; i++) { const h = hides[n++]; h.x = c.x + cos(c.a) * h.u; h.y = c.y + sin(c.a) * h.u; } }
  /* Nobody is driven over: whoever did not get out of the way is pushed out of it. */
  function shove(s, c) { if (abs(c.x - s.player.x) > 1800 || abs(c.y - s.player.y) > 1800) return; const cx = floor((c.x + c.hx) / 2 / CELL), cy = floor((c.y + c.hy) / 2 / CELL); for (let j = max(0, cy - 2); j <= min(gh - 1, cy + 2); j++) for (let i = max(0, cx - 2); i <= min(gw - 1, cx + 2); i++) for (let n = head[j * gw + i]; n >= 0; n = link[n]) { const o = ents[n]; if (o.z > 30 || !(boxed(o.x, o.y, c.x, c.y, c.a, 56 + o.r, 27 + o.r) || boxed(o.x, o.y, c.hx, c.hy, c.ha, 34 + o.r, 11 + o.r))) continue; const q = geo.push(o.x, o.y, o.r, 0, o.tall); o.x = q.x; o.y = q.y; } }
  /* A horse that broke loose: it runs on along the street, and is led back when all is quiet. */
  function runaway(s, c, pd, wolf) {
    const l = c.loose, far = min(1100, reachOf(c) - 60); if (!l.back) { const near = wolf && hypot(s.player.x - l.x, s.player.y - l.y) < 700; l.v += clamp((l.d < far && (near || l.d < 500) ? 330 : 0) - l.v, -500 * DT, 300 * DT); l.d = min(far, l.d + l.v * DT); if (l.d >= far - 1 || (!near && l.d > 500)) { l.calm = (l.calm || 0) + (near ? 0 : DT); if (l.calm > 7) l.back = 1; } } else { l.v = 70; l.d -= l.v * DT; if (wolf && hypot(s.player.x - l.x, s.player.y - l.y) < 270) { l.back = 0; l.calm = 0; } }
    at(c, c.d + max(0, l.d)); l.x = AX; l.y = AY; const a = l.back && l.d > 30 ? AH + PI : AH; l.a = wrap(l.a + clamp(wrap(a - l.a), -5 * DT, 5 * DT)); if (l.d <= 0 && abs(wrap(l.a - c.ha)) < 0.12) { c.loose = null; c.fright = 0; } if (l.d < 0) l.d = 0;
  }
  function reachOf(c) { const P = plan(); let d = -c.d, lo = 0; for (let i = 0; i < c.way.length - 1; i++) { const l = P.lanes[c.way[i]], q = turnOf(l, c.way[i + 1]); d += l.L - q.cut - lo + q.L; lo = q.cut; } return d; }

  // ==== Dogs and rats =============================================================
  /* The rats are mine only as long as nobody else keeps any. */
  const RATS = () => (WW.ANIMAL && WW.ANIMAL.rat ? ['dog'] : ['dog', 'rat']);
  function stray(s, kind) { const D = kind === 'dog'; return { id: s.next++, group: 'animal', kind, look: (rnd(s) * 1e6) | 0, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, r: D ? 8 : 4, tall: D ? 30 : 8, heading: rnd(s) * 6, hp: D ? 20 : 1, mode: 'idle', act: 'sit', t: 0, speed: 0, wait: rnd(s) * 3, goal: null, home: null, bored: 0, next: 0, loud: 0, stay: 2 }; }
  function putStray(s, o, first) { const P = plan(), p = s.player, R = o.kind === 'dog' ? T.ring - 500 : 900; for (let n = 0; n < (first ? 12 : 4); n++) { const E = P.edges[somewhere(s)], t = 40 + rnd(s) * (E.L - 80), k = rnd(s) < 0.5 ? 1 : -1, x = E.ax + E.ux * t + E.nx * k * E.side, y = E.ay + E.uy * t + E.ny * k * E.side, d = hypot(x - p.x, y - p.y); if (E.wild || d > R || d < 200 || (!first && !(o.kind === 'rat' ? d > 420 : unseen(s, x, y)))) continue; set(o, x, y); o.home = [x, y]; o.edge = E.i; o.goal = null; o.mode = 'idle'; o.hp = o.kind === 'dog' ? 20 : 1; o.t = 0; return true; } return false; }
  /* He howls, and the dogs answer. Those who hear it put their heads back too, each a little later than the one before, and then they come: they sit down round him, go where he goes, and never bark at him again that night (o.kin).
   * Whoever has eaten a dog is no kin of theirs: they whimper and run, whether he howls or not, and the more he has eaten the further off (p.dogs). Beyond them the whole town answers, dogs nobody sees (s.pack). */
  const PACK = { stay: 45, near: 95, lost: 1300, fear: 260, more: 90 };
  function answers(s) {
    const p = s.player, own = s.noises.find((n) => n.kind === 'howl' && n.by === 'player'); if (own && beast(p)) {
      const shy = p.dogs >= 1; s.pack = []; for (let i = 0, n = shy ? 2 : 7 + Math.floor(rnd(s) * 3), t = 2.1; i < n; i++) { t += 0.35 + rnd(s) * 1.3; const a = rnd(s) * 6.283, r = 900 + rnd(s) * 2200; s.pack.push([s.time + t, p.x + cos(a) * r, p.y + sin(a) * r]); }
      for (const o of s.strays) if (o.kind === 'dog' && o.hp > 0 && o.mode !== 'gone' && o.mode !== 'under' && hypot(own.x - o.x, own.y - o.y) < own.r) { o.goal = null; o.t = 0; if (shy) o.mode = 'flee'; else { o.mode = 'call'; o.next = 1.4 + rnd(s) * 2.2; o.sung = 0; } }
    }
    if (s.pack && s.pack.length) s.pack = s.pack.filter((q) => { if (q[0] > s.time) return true; emit(s, 'dogcall', { x: q[1], y: q[2], z: 30, far: 1 }); return false; });
  }
  function called(s, o, p, d, wolf) {
    if (o.kind !== 'dog') return false;
    if (wolf && p.dogs >= 1 && o.mode !== 'flee' && d < PACK.fear + PACK.more * min(4, p.dogs) && (d < 150 || geo.sees(o.x, o.y, 26, p.x, p.y, p.z + 40))) { o.mode = 'flee'; o.t = 0; o.goal = null; if (s.time > o.loud) { o.loud = s.time + 3; emit(s, 'whimper', { x: o.x, y: o.y, z: 20, id: o.id }); } return false; }
    if (o.mode !== 'call' && o.mode !== 'kin') return false; if (!wolf || (o.mode === 'kin' && (o.t > PACK.stay || d > PACK.lost))) { o.mode = 'idle'; o.act = 'sit'; o.home = [o.x, o.y]; o.edge = streetAt(plan(), o.x, o.y).i; o.goal = null; o.t = 0; o.bored = s.time + 20; return false; }
    if (o.mode === 'call') { o.speed = 0; if (o.t < o.next) { o.act = 'sit'; face(o, atan2(p.y - o.y, p.x - o.x), DT, 5); return true; } if (!o.sung) { o.sung = 1; emit(s, 'dogcall', { x: o.x, y: o.y, z: 30, id: o.id }); } o.act = 'howl'; if (o.t > o.next + 2.4) { o.mode = 'kin'; o.kin = 1; o.t = 0; } return true; }
    const ring = PACK.near + (o.id % 4) * 22, a = (o.id * 2.4) % 6.283, x = p.x + cos(a) * ring, y = p.y + sin(a) * ring, e = hypot(x - o.x, y - o.y); if (e > (o.act === 'sit' ? 90 : 26) && d > 60) { o.act = e > 220 ? 'run' : 'trot'; move(s, o, x, y, e > 220 ? 285 : 110, DT); } else { o.speed = 0; o.act = 'sit'; face(o, atan2(p.y - o.y, p.x - o.x), DT, 4); } return true;
  }
  function strays(s) {
    answers(s);
    const p = s.player, day = s.mode === 'day', wolf = beast(p); for (const o of s.strays) { o.px = o.x; o.py = o.y; o.pz = o.z; o.t += DT; const d = hypot(p.x - o.x, p.y - o.y); if (o.mode === 'gone' || o.hp <= 0) { if (o.hp <= 0 && o.mode !== 'dead' && o.mode !== 'gone') { o.mode = 'dead'; o.t = 0; } if (o.t > 40 && d > 1200) putStray(s, o); continue; } if (o.home === null || d > (o.kind === 'dog' ? T.ring + 200 : 1100)) { if ((s.frame + o.id) % 20 === 0) putStray(s, o); continue; } if (o.stagger > 0) { o.stagger -= DT; o.speed = 0; continue; } if (o.mode === 'down') { o.mode = o.kind === 'dog' ? 'flee' : 'idle'; o.t = 0; }
      if (o.kind === 'rat') { rat(s, o, d); continue; } if (cowed(s, o)) continue; if (called(s, o, p, d, wolf)) continue; const see = 430 * (p.crouch > 0.5 ? 0.45 : 1) * (p.hidden ? 0.3 : 1);
      if (o.mode === 'idle' && wolf && !o.kin && s.time > o.bored && d < see && (s.frame + o.id) % 7 === 0 && (d < 130 || geo.sees(o.x, o.y, 26, p.x, p.y, p.z + 40))) { o.mode = 'bark'; o.t = 0; o.next = 0.2; o.loud = 0; o.goal = null; }
      if (o.mode === 'bark') { // it keeps off, makes a noise about you, and will not let go
        const a = atan2(p.y - o.y, p.x - o.x); o.act = 'bark'; o.next -= DT; if (o.next <= 0) { o.next = 0.32 + rnd(s) * 0.5; emit(s, 'bark', { x: o.x, y: o.y, z: 25, id: o.id }); if (s.time > o.loud) { o.loud = s.time + 2.4; noise(s, o.x, o.y, 620, 'bark', o.id); } } if ((s.frame + o.id) % 45 === 0) o.lost = d > 130 && !geo.sees(o.x, o.y, 26, p.x, p.y, p.z + 40) ? (o.lost || 0) + 1 : 0; if (!wolf || o.t > 15 || d > 760 || o.lost > 2) { o.lost = 0; o.mode = 'idle'; o.act = 'sit'; o.bored = s.time + 18; o.goal = null; continue; } if (d < 125 && p.z < 60) { o.mode = 'flee'; o.t = 0; emit(s, 'yelp', { x: o.x, y: o.y, z: 20, id: o.id }); continue; } if (d > 250 && hypot(o.x - o.home[0], o.y - o.home[1]) < 900) move(s, o, p.x, p.y, 200, DT); else { o.speed = 0; face(o, a, DT, 8); } continue; }
      if (o.mode === 'flee') { o.act = 'run'; const a = atan2(o.y - p.y, o.x - p.x), E = plan().edges[o.edge], k = cos(a) * E.ux + sin(a) * E.uy > 0 ? 1 : -1, l = clamp(lat(E, o.x, o.y), -E.side, E.side); move(s, o, o.x + E.ux * k * 100 - E.nx * (lat(E, o.x, o.y) - l), o.y + E.uy * k * 100 - E.ny * (lat(E, o.x, o.y) - l), 290, DT); if (o.t > 2.6 || d > 420) { o.mode = 'idle'; o.home = [o.x, o.y]; o.edge = streetAt(plan(), o.x, o.y).i; o.t = 0; } continue; }
      if (!wolf && d < 150 && d > 40 && p.speed > 20 && p.speed < 150 && s.time > o.bored) { o.act = 'wag'; move(s, o, p.x, p.y, 90, DT); if (o.t > 8) { o.bored = s.time + 20; o.t = 0; } continue; } if (o.goal) { o.act = 'trot'; if (move(s, o, o.goal[0], o.goal[1], 78, DT) < 12 || o.t > 9) { o.goal = null; o.t = 0; o.stay = 1.5 + rnd(s) * 9; o.act = pick(s, ['sit', 'sniff', 'lie', 'scratch']); } } else { o.speed = 0; if (o.t > o.stay) { o.t = 0; const E = plan().edges[o.edge], t = clamp((o.home[0] - E.ax) * E.ux + (o.home[1] - E.ay) * E.uy + (rnd(s) - 0.5) * 420, 30, E.L - 30), f = (rnd(s) < 0.75 ? sign(lat(E, o.x, o.y)) || 1 : -1) * E.side; o.goal = [E.ax + E.ux * t + E.nx * f, E.ay + E.uy * t + E.ny * f]; } } }
    if (s.frame % 50 === 0) for (const kind of RATS()) { const n = s.strays.reduce((k, o) => k + (o.kind === kind ? 1 : 0), 0); if (n < T[kind + 's'][day ? 'day' : 'night']) { const o = stray(s, kind); if (putStray(s, o)) s.strays.push(o); } }
  }
  function rat(s, o, d) { const E = plan().edges[o.edge]; if (o.goal) { o.act = 'run'; const e = hypot(o.goal[0] - o.x, o.goal[1] - o.y); o.heading = atan2(o.goal[1] - o.y, o.goal[0] - o.x); o.speed = min(190, e / DT); o.x += cos(o.heading) * o.speed * DT; o.y += sin(o.heading) * o.speed * DT; if (e < 5) { o.goal = null; o.t = 0; } return; } o.act = 'sniff'; o.speed = 0; if (o.t > o.stay || d < 120) { if (d < 120) emit(s, 'scurry', { x: o.x, y: o.y, z: 3 }); o.t = 0; o.stay = 1 + rnd(s) * 6; const t0 = (o.x - E.ax) * E.ux + (o.y - E.ay) * E.uy, k = d < 120 ? (((s.player.x - o.x) * E.ux + (s.player.y - o.y) * E.uy) > 0 ? -1 : 1) : rnd(s) < 0.5 ? 1 : -1, t = clamp(t0 + k * (50 + rnd(s) * (d < 120 ? 380 : 120)), 20, E.L - 20), f = (sign(lat(E, o.x, o.y)) || 1) * (E.side + 4); o.goal = [E.ax + E.ux * t + E.nx * f, E.ay + E.uy * t + E.ny * f]; } }

  // ==== For the picture only: never called by the rules ============================
  /* What nobody else draws: goods in the hands, things let fall, dogs, rats, stones, the cover of a carriage and its driver. `see` gives the distance or 0. */
  let ink = null, inkT = 0;
  function show(G, s, see, alpha, night, lamps) {
    const hex = WW.hex, c = ink || (ink = { oak: hex('#6b5238'), dark: hex('#3f3022'), wick: hex('#a88650'), sack: hex('#b9a883'), iron: hex('#7d838c'), flame: hex('#ffc665'), wax: hex('#e6dfcf'), cloth: [hex('#7a3b34'), hex('#3f5a4a'), hex('#4a4f78')], });
    let X = 0, Y = 0, Z = 0, ca = 1, sa = 0; const from = (o, a) => { X = lerp(o.px, o.x, alpha); Y = lerp(o.py, o.y, alpha); Z = lerp(o.pz || 0, o.z || 0, alpha); ca = cos(a); sa = sin(a); };
    const cap = (f0, h0, r0, f1, h1, r1, a, b, col, glow) => G.cap(X + ca * f0 - sa * r0, Z + h0, Y + sa * f0 + ca * r0, X + ca * f1 - sa * r1, Z + h1, Y + sa * f1 + ca * r1, a, b, col, glow || 0), box = (f, h, r, l, t, w, col, glow) => G.box(X + ca * f - sa * r, Z + h, Y + sa * f + ca * r, [ca * l, 0, sa * l], [0, t, 0], [-sa * w, 0, ca * w], col, glow || 0);
    const goods = (k, down, id, o) => {
      const f = down ? 0 : 15, h = down ? 0 : 38; if (k === 'crate') { box(f, h + 8, 0, 17, 15, 20, c.oak); box(f, h + 8, 0, 18, 3, 21, c.dark); } else if (k === 'barrel') { cap(f, h + 8, -7, f, h + 8, 7, 9, 9, c.oak); cap(f, h + 8, -6, f, h + 8, -5, 9.6, 9.6, c.dark); cap(f, h + 8, 5, f, h + 8, 6, 9.6, 9.6, c.dark); } else if (k === 'sack' && down) cap(-8, 6, 0, 8, 5, 2, 8, 6, c.sack); else if (k === 'basket' && down) { cap(0, 6, -3, 2, 6, 5, 6, 5, c.wick); cap(12, 3, 4, 14, 3, 4, 3, 3, c.wax); cap(9, 3, -8, 10, 3, -8, 3, 3, c.cloth[0]); } else if (k === 'bundle') cap(f - 5, h + 4, -9, f - 5, h + 5, 9, 6, 6, c.cloth[id % 3]);
      else if (k === 'pail') { const e = !down && o && o.look === 'child' ? 0.68 : 1, stood = !down && o && o.act === 'draw' /* both hands on the rope: it stands beside him */, r = down ? 0 : (stood ? 14 : 11) * e, y = down ? 5 : stood ? 4 * e : 15 * e; cap(down ? -4 : 2, y, r, down ? 4 : 2, y + (down ? 0 : 9 * e), r, 4.6 * e, 5.6 * e, c.oak); if (!down) cap(2, y + 11 * e, r, 2, y + (stood ? 14 : 20) * e, r, 0.7 * e, 0.7 * e, c.iron); } else if (k === 'broom') { const w = down ? 0 : sin(s.time * 3.4 + id) * 10; if (down) cap(-24, 2, 0, 24, 2, 4, 1.1, 1.1, c.oak); else { cap(9, 46, 5, 19 + abs(w) * 0.2, 8, w, 1, 1, c.oak); cap(19, 9, w, 23, 2, w * 1.15, 2, 4.5, c.wick); } }
      else if (k === 'horse') { const h = o.act === 'sit' ? 25 : o.act === 'squat' ? 15 : o.tall * 0.52; cap(9, h, -2.6, 9, h, 2.6, 1.7, 1.5, c.wick); cap(9, h + 0.8, 2.8, 9, h + 3.6, 4, 1.1, 0.8, c.wick); cap(9, h + 3.8, 4, 9, h + 3, 5.8, 0.9, 0.6, c.wick); if (!G.low) { for (const v of [-2.4, 2.4]) for (const e of [-0.9, 0.9]) cap(9 + e, h - 1, v, 9 + e, h - 4, v, 0.6, 0.5, c.oak); cap(8.4, h + 4.4, 3.8, 8.4, h + 5.4, 3.9, 0.4, 0.2, c.oak); } } // one ear
      else if (k === 'sticks') { if (down) for (let i = 0; i < 5; i++) cap(-15 + i * 2, 1.4, i * 7 - 15, 14 + i, 1.4, i * 5 - 9, 1.1, 0.9, c.wick); else { for (let i = 0; i < 5; i++) cap(-17 + (i % 3) * 2, 21 + i * 1.1, 12 + (i % 2) * 2.4, 18 - (i % 2) * 3, 21.8 + i * 1.1, 12 + (i % 2) * 2.4, 1.1, 1, c.wick); cap(-7, 23, 13, 7, 23, 13, 4.2, 4.2, c.sack); cap(0, 27, 12.6, 0, 31, 10.5, 0.6, 0.6, c.sack); } } // by a cord in one hand, half a cloth over them
      else if (k === 'stick') { cap(15, 40, -10, 15, 42, 10, 1.1, 1, c.wick); if (!G.low) cap(14, 45, 4, 17, 42.6, 5, 0.5, 0.8, c.iron); }
      else if (k === 'book') { const e = !down && o && o.act === 'read', f1 = down ? 0 : e ? 13 : 1, h1 = down ? 1.6 : e ? 42 : 33, r1 = down || e ? 0 : 12; if (e) for (const v of [-5.2, 5.2]) { box(f1, h1, v, 11, 1.4, 10, c.dark); box(f1, h1 + 1.1, v, 10, 1, 9, c.wax); } else { box(f1, h1, r1, 13, down ? 2.8 : 11, down ? 10 : 2.8, c.dark); box(f1 + 0.6, h1, r1, 13, down ? 1.8 : 10, down ? 9 : 1.8, c.wax); } } // open before him, under his arm, or on the ground
      else if (k === 'key') { box(-3, 1.6, 0, 9, 1.2, 1.4, c.iron); box(4, 1.6, 0, 3.4, 1.2, 5, c.iron); box(-10, 1.6, 2, 7, 1.4, 4.4, c.wick); } // on its wooden tag
      else if (k === 'blanket') { box(0, 2, 0, 19, 4, 13, c.sack); box(3, 4.6, 0, 11, 1.8, 13.4, c.cloth[2]); }
      else if (k === 'candle') { cap(12, 42, 3, 12, 48, 3, 1.1, 0.9, c.wax); cap(12, 49.5, 3, 12, 51, 3, 1, 0.4, c.flame, 3 * night); G.sprite(X + ca * 12 - sa * 3, Z + 50, Y + sa * 12 + ca * 3, 13, [1, 0.72, 0.36], 0.5 * night, 0); }
      else if (k === 'lantern') { const lf = 13, lr = -10, lh = down ? 6 : 27; if (!down) cap(9, 36, lr, lf, lh + 8, lr, 0.8, 0.8, c.iron); box(lf, lh, lr, 5.4, 8, 5.4, night ? c.flame : c.wax, down ? 0.6 * night : 3 * night); box(lf, lh + 4.8, lr, 8.4, 1.6, 8.4, c.iron); box(lf, lh + 6.4, lr, 4, 1.8, 4, c.iron); box(lf, lh - 4.6, lr, 8.4, 1.4, 8.4, c.iron); for (let i = 0; i < 4; i++) box(lf + (i & 1 ? 3.3 : -3.3), lh, lr + (i & 2 ? 3.3 : -3.3), 1.2, 8, 1.2, c.iron); const x = X + ca * lf - sa * lr, y = Y + sa * lf + ca * lr; if (night) { G.sprite(x, Z + lh, y, 26, [1, 0.72, 0.36], down ? 0.25 : 0.55, 0); lamps.push({ x, y: Z + lh + 6, z: y, r: down ? 150 : 330, dx: 0, dy: -1, dz: 0, cos: -1 }); } }
      else if (k === 'barrow') { const q = down ? 0 : 36; box(q, 20, 0, 36, 3, 22, c.oak); box(q, 25, 11, 36, 8, 2, c.oak); box(q, 25, -11, 36, 8, 2, c.oak); box(q + 17, 25, 0, 2, 9, 22, c.oak); for (const v of [-1, 1]) cap(q - 16, 20, v * 9, q - 36, down ? 6 : 31, v * 9, 1.3, 1.3, c.oak); cap(q + 16, 9, -1.5, q + 16, 9, 1.5, 9, 9, c.dark); cap(q - 6, 28, -4, q - 4, 29, 4, 8, 7, c.sack); cap(q + 8, 28, -3, q + 9, 28, 5, 7, 6, c.wick); if (down) cap(q - 14, 18, 0, q - 14, 2, 0, 1.4, 1.4, c.oak); }
    };
    const Q = s.mode === 'day' && !s.lane && s.town && s.town.sign && plan().bowls; if (Q && see(Q, 1300)) { X = Q.x; Y = Q.y; Z = 0; ca = cos(Q.a); sa = sin(Q.a); box(0, 15.5, 0, 54, 2.6, 14, c.oak); for (const v of [-20, 20]) box(v, 7, 0, 3, 14, 11, c.dark); for (let i = 0; i < s.town.sign.set; i++) { const u = [-19, -8, 3, 18][i]; cap(u, 19, 0, u, 20.4, 0, 3.2, 4.3, c.dark); cap(u, 21.6, 0, u, 21.9, 0, 3.3, 3.3, c.wax); } }
    if (s.town && s.town.wash && !s.lane) linen(G, s, see, alpha, c); if (s.evening) WW.evening.show(G, s, see, alpha); for (const o of s.people) if (o.carry && o.mode !== 'in' && o.mode !== 'gone' && !o.held && o.mode !== 'down' && o.hp > 0) { const d = see(o, 1100); if (d && (d < 700 || o.carry === 'barrow' || o.carry === 'lantern')) { from(o, o.heading); G.low = d > 420; goods(o.carry, false, o.id, o); } } for (const l of s.litter) if (see(l, 900)) { X = l.x; Y = l.y; Z = l.z || 0; ca = cos(l.a); sa = sin(l.a); goods(l.kind, true, 1); } G.low = true;
    for (const b of s.stones) { from(b, 0); cap(0, 0, 0, 0.5, 0, 0, 3, 2.6, c.iron); } G.low = false; const draw = WW.parts && WW.parts.animal, now = s.time + alpha / 60, dt = clamp(now - inkT, 0, 0.1); inkT = now;
    if (draw) for (const o of s.strays) { if (o.mode === 'gone') continue; const d = see(o, o.kind === 'rat' ? 420 : 1300); if (d) draw(s, o, { x: lerp(o.px, o.x, alpha), y: lerp(o.py, o.y, alpha), z: lerp(o.pz || 0, o.z || 0, alpha) }, dt, d > 700); }
    for (const q of s.carts) { if (!see(q, 3000)) continue; X = lerp(q.px, q.x, alpha); Y = lerp(q.py, q.y, alpha); Z = 0; const a = q.pa === undefined ? q.a : q.pa + wrap(q.a - q.pa) * alpha; ca = cos(a); sa = sin(a); const col = c.cloth[q.key % 3]; if (q.kind === 'carriage') { box(-4, 66, 0, 96, 40, 50, c.oak); box(-4, 91, 0, 104, 6, 55, col); for (const v of [-25.5, 25.5]) { box(-26, 72, v, 22, 20, 1.5, col); box(16, 72, v, 22, 20, 1.5, col); } if (night) { cap(47, 74, 22, 47, 78, 22, 3, 3, c.flame, 2.5); G.sprite(X + ca * 48 - sa * 22, 76, Y + sa * 48 + ca * 22, 22, [1, 0.72, 0.36], 0.5, 0); } } }
  }

  /* The washing place: the plank at the water, two posts and a line with sheets, his shirt and coat, the breeches on the bush, a bucket, the basket, and a cloth over two eggs on a flat stone. */
  function linen(G, s, see, alpha, c) {
    const Q = plan().wash; if (!Q) return; const D = see(Q, 1900); if (!D) return; const W = geo.world, t = s.time + alpha / 60, on = s.town.wash.shirt; if (!c.linen) Object.assign(c, { linen: WW.hex('#d9d3c3'), wool: WW.hex('#4f4a3c'), hose: WW.hex('#5e4c38'), leaf: WW.hex('#47593a'), leaf2: WW.hex('#394a30'), stone: WW.hex('#85817a') });
    const cap = (x0, y0, h0, x1, y1, h1, a, b, col) => G.cap(x0, h0, y0, x1, h1, y1, a, b, col, 0), box = (x, y, h, lx, ly, th, wx, wy, col) => G.box(x, h, y, [lx, 0, ly], [0, th, 0], [wx, 0, wy], col, 0);
    const [ax, ay, bx, by] = Q.line, l = hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l, sag = (u) => 58 - 28 * u * (1 - u), at = (u) => [ax + ux * l * u, ay + uy * l * u]; G.low = D > 700;
    for (const [x, y] of [[ax, ay], [bx, by]]) cap(x, y, -6, x, y, 62, 2.4, 1.8, c.oak); for (let i = 0; i < 6; i++) { const p = at(i / 6), q = at((i + 1) / 6); cap(p[0], p[1], sag(i / 6), q[0], q[1], sag((i + 1) / 6), 0.5, 0.5, c.sack); }
    /* Whatever hangs there moves a little in the wind, more at its lower edge. */
    const cloth = (u, w, h, col) => { const [x, y] = at(u), b = sin(t * 1.1 + u * 9) * 2.2 + sin(t * 2.7 + u * 5) * 0.8, z = sag(u); for (let i = 0; i < 2; i++) { const e = b * (i ? 1 : 0.35); box(x - uy * e, y + ux * e, z - h * (0.25 + 0.5 * i), ux * w, uy * w, h * 0.5 + 0.6, -uy * 0.9, ux * 0.9, col); } return [x, y, z]; };
    const sleeves = (q, w, h, a, col) => { for (const v of [-w, w]) cap(q[0] + ux * v, q[1] + uy * v, q[2] - 3, q[0] + ux * v * 1.55, q[1] + uy * v * 1.55, q[2] - h, a, a * 0.75, col); };
    cloth(0.12, 34, 40, c.linen); cloth(0.29, 38, 42, c.linen); cloth(0.47, 30, 38, c.linen); if (on) { sleeves(cloth(0.7, 19, 27, c.sack), 9, 19, 3, c.sack); sleeves(cloth(0.88, 21, 36, c.wool), 10, 23, 3.4, c.wool); }
    const [gx, gy] = Q.bush; for (let i = 0; i < 7; i++) { const a = i * 2.4, e = i ? 12 : 0, h = 12 + ((i * 7) % 5) * 3; cap(gx + cos(a) * e, gy + sin(a) * e, h - 4, gx + cos(a) * e * 1.2, gy + sin(a) * e * 1.2, h + 7, 12, 9.5, i & 1 ? c.leaf : c.leaf2); } if (on) for (const v of [-1, 1]) cap(gx - 8, gy + v * 3.4, 33, gx - 20, gy + v * 6.5, 14, 4, 3, c.hose);
    const X = Q.scrub[0], E = Q.edge, T1 = Q.top; box(X, E, T1 - 1.4, 54, 0, 2.8, 0, 16, c.oak); for (const v of [-22, 22]) cap(X + v, E, T1 - 34, X + v, E, T1 - 2, 2, 2, c.dark);
    if (!G.low) {
      box(X + 4, E - 1, T1 + 1, 20, 3, 1.6, -2, 9, c.linen); cap(X - 16, E, T1 + 2, X - 10, E + 2, T1 + 2, 3, 2.4, c.linen); const tub = (x, y, r, h, col) => { const g = W.ground(x, y); cap(x, y, g + r * 0.5, x, y, g + h, r * 0.86, r, col); return g + h; };
      const b = tub(ax + 38, ay + 26, 11, 10, c.wick); cap(ax + 33, ay + 26, b + 5, ax + 43, ay + 27, b + 5, 6, 5.4, c.linen); const k = tub(bx - 14, by + 34, 7, 11, c.oak); cap(bx - 14, by + 34, k + 6, bx - 14, by + 34, k + 6.6, 5.6, 5.6, c.iron);
      const x = bx + 6, y = by + 48; cap(x - 6, y, 1, x + 6, y, 1, 7, 6, c.stone); box(x, y, 8, 11, 1, 1, -1, 9, c.linen); for (const v of [-2.4, 2.4]) cap(x + v, y, 9, x + v, y + 1, 9.6, 2.4, 2, c.linen);
    } G.low = false;
  }

  // ==== Every step ================================================================
  /* What people remember of this night: who was brought in hurt, who knows his face, who saw the wolf or a body and where, which talks have been told and by whom, who went out to look for his own, which streets have seen something; and of Agnes and Kester what is in his(). */
  const fresh1 = () => ({ his: { away: 1, gone: 0, been: 0, back: ['agnes', 'wat'], word: 12, told: 0, met: -99, sums: [] }, round: null, sign: { rang: 0, still: 0, soon: 0, half: null, bowl: 0, set: 0, next: 0, by: 0, said: 0, back: 0, woof: 0 }, wash: { met: 0, shirt: 1 }, hurt: [], knew: [], saw: {}, lay: {}, talked: [], told: {}, out4: {}, search: 0, seen: {}, did: '', party: 0 });
  function init(s) {
    const P = plan(), day = s.mode === 'day', n = (day ? K.day : K.night) + Math.round(P.stalls.length * (day ? 1 : 0.3)); s.town = { wary: {}, shut: {}, i: 0, mate: 0, mates: 0, well: [], want: 0, out: 0, near: 0, voice: 1, word: 0, last: [], rest: {}, chat: null, sober: 0, sill: 4, bell: 0, struck: -1, ...fresh1() }; s.talk = null; s.litter = []; s.stones = []; s.strays = []; s.people = []; s.carts = []; geo.moving = []; for (let i = 0; i < n; i++) s.people.push(person(s));
    s.town.at = [s.player.x, s.player.y]; if (day && P.round) s.town.round = newRound(s); fill(s); newCarts(s); for (const k of RATS()) for (let i = 0; i < T[k + 's'][s.mode]; i++) { const o = stray(s, k); if (putStray(s, o, true)) s.strays.push(o); } parts(s);
  }
  /* Everybody finds a place at once: at the start, and when the player is suddenly somewhere else. */
  function fill(s) { const G = s.town, p = s.player; for (const o of s.people) if (!o.wild && !apart1(o) && o.mode !== 'dead' && o.hp > 0 && reach(o, p) > T.ring) { clean(o); o.mode = 'in'; } census(s); for (const o of s.people) { if (o.wild || o.inside || apart1(o) || o.mode !== 'in') continue; if (G.out >= G.want) { o.until = s.time + rnd(s) * 20; continue; } if (enter(s, o, true)) G.out++; } census(s); }
  function moved(s) { const p = s.player, at = s.town.at, far = abs(p.x - at[0]) + abs(p.y - at[1]) > 700; at[0] = p.x; at[1] = p.y; if (!far) return false; fill(s); for (const c of s.carts) if (!c.led && !c.dead && reach(c, p) > T.ring) putCart(s, c, true); for (const o of s.strays) if (reach(o, p) > 1500) putStray(s, o, true); return true;
  }
  function step(s, inp) {
    if (!s.town) init(s); if (!s.town.knew) { Object.assign(s.town, fresh1()); s.talk = null; } /* a night saved before people had names */ if (!s.town.sign) s.town.sign = fresh1().sign; if (!s.town.wash) s.town.wash = fresh1().wash; const jump = moved(s), E = s.evening ? WW.evening : null; if (!E) { curfew(s); his(s); steward(s, jump); bowls(s); river(s, jump); if (s.town.mark) WW.marks.step(s); } crowdGrid(s); if (s.frame === 1 || s.frame % 30 === 0) { census(s); if (hurts.length) friends(s); } else if (censusOf !== s) census(s, 1); censusOf = s; const l = s.people; for (let i = 0; i < l.length; i++) { const dt = pace(s, l[i], i); if (dt) (stopped(s, l[i]) ? stand1 : l[i].eve ? E.person : l[i].his ? hisDay : l[i].mark && WW.marks ? WW.marks.person : human)(s, l[i], dt); } meets(s);
    if (s.frame === 1) remains(s); for (const c of s.carts) drive(s, c); if (s.frame % 40 === 0 && s.carts.length) { const c = s.carts[((s.frame / 40) | 0) % s.carts.length]; if (!c.led && !c.dead && reach(c, s.player) > T.ring + 700 && unseen(s, c.x, c.y)) putCart(s, c); } nags(s); weeps(s); parts(s); if (s.stones.length) stones(s); strays(s); direct(s); if (E) E.play(s, inp); else { if (s.tip && s.tip.act === 'clothes') s.tip = null; talking(s, inp); takes(s, inp); voices(s); }
    if (s.frame % 120 === 0) { const day = s.mode === 'day', n = (day ? K.day : K.night) + Math.round(plan().stalls.length * (day ? 1 : 0.3)); s.people = s.people.filter((o) => o.mode !== 'gone'); const m = s.people.filter((o) => o.hp > 0 && !o.inside && !apart1(o)).length; /* the dead stay where they lie */ if (m < n && m) s.people.push(person(s)); else if (m > n + 8) { const i = s.people.findIndex((o) => o.mode === 'in' && !o.wild && !o.inside); if (i >= 0) s.people.splice(i, 1); } }
  } let censusOf = null;
  /* Whoever makes him a wolf, from wherever: in that same moment the two are not there any more. */
  const become0 = WW.become; WW.become = (s, form) => { become0(s, form); if (form === 'wolf' && s.town && s.people.some((o) => o.his)) away(s); };
  /* What evening.js and marks.js move their people with. */
  const kit = { K, T, go, slip, face, set, figure, wear, jam, yields, tell, luck, faces, mind, lostTo, within, toll1, move, human, rammed, aside, cry, clean, inside, unseen, road, roadAt, convoy, nags: toll2, stray, meets };
  WW.mod.crowd = { init, step, parts, show, plan, touches, fright, kit, TUNE: T, WORDS: { FEAR, SEEN, HEARD, BODY, PLEAD, VICTIM, CHANGED, KNOWN, STONES, WHOA, WATCH_SEES, DRUNK_SEES, FETCH, TOLD, STARE, SHOVED, MOURN, LINES, WARES, SCRAPS, NEWS, NAG, TALKS, HAGGLE, WINDOW, SILL, ASK, NOT_NOW, NOD, TORN, SHEET, BIER, OWN, STROKE, SKY, HURT, HIS, SUMS, NUMBER } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
