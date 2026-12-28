/* What people say when the farmer talks to them. Two to four short lines each, and none of them is heard twice in one night.
 * WW.talks.pick(tags, facts, used, told, luck) -> {id, lines} or null when he has nothing left to say.
 *   tags: words for who he is, where he stands and what he knows ('carter', 'man', 'market', 'night', 'wolf' ...), see TAGS
 *   facts: what the marks in the lines stand for, see MARKS. A talk with a mark nobody can fill is left out
 *   used: the ids of tonight, for everybody. told: those out of his own mouth. luck(): a number 0 to 1
 * A talk is [id, what it needs, line, line ...]. It needs every word before the first line: 'a b' both, 'a|b' one of them, '!a' not that.
 * A line that begins with 'Wat: ' (or Agnes, or Tom) is said by him while the other one is asked; pick() then gives `by`, a name or '' for each line.
 *
 * What may be said is in docs/WORLD.md. Debt is owed to the manor and to nobody else: rent, fines, the mill, the oven, goods from the steward's store.
 * No people, faith or foreign land is ever blamed. Nobody knows what the lords are, and nobody says so. Of the small ones it is only heard that they are gone. Nobody is funny. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const TALKS = [
    // ---- Their own dead -----------------------------------------------------------
    ['mine-found', 'kindead !eaten', 'They found my {lostas}. {place}.', 'I closed {his} eyes. Nobody else would.', '{lost}. Say it. {lost}.'],
    ['mine-cold', 'kindead !eaten', '{lost} is dead.', '{He} went out for so little. A minute, {he} said.', 'I still have {his} cup on the table.'],
    ['mine-torn', 'kindead eaten', 'They wouldn’t let me see {him}.', 'They said, remember {him} as {he} was.', 'What is left, then? What did it leave me?'],
    ['mine-sheet', 'kindead eaten', 'That was my {lostas} under the sheet.', 'I knew {him} by the shoes.', 'Leave me be now.'],
    ['mine-tell', 'kindead', 'My {lostas} is dead.', 'I have to go and tell the others.', 'I keep walking past the door.'],
    ['gone-ask', 'kingone', 'Have you seen {lost}? My {lostas}.', '{He} should be home by now.', 'If you see {him}, tell {him} I’m up. I have a light on.'],
    ['gone-bed', 'kingone', '{lost} hasn’t come home.', 'I asked at every door in the street.', 'They all said, wait until morning.'],
    ['gone-road', 'kingone', 'You walk about a good deal. Did you see my {lostas}?', '{lostfull}. People know {him}.', 'No. No, nobody has.'],
    ['gone-watch', 'kingone', 'I told the watch that {lost} is missing.', 'They asked if {he} drank.', '{He}’s my {lostas}, I said. Write {his} name down.'],
    // ---- The night before -------------------------------------------------------------
    ['past-mine', 'beforekin', 'We buried my {pastas} this morning.', '{past}. You may have known {him}.', 'The ground was wet. They had to dig it twice.'],
    ['past-mine2', 'beforekin', 'Last night there were more of us.', 'This morning I cut the bread for {past} as well.', 'I didn’t know what to do with it.'],
    ['past-name', 'before !beforekin day', 'You heard about {pastfull}?', 'Dead. Last night.', 'I spoke to {him} on Sunday. About nothing. About the rain.'],
    ['past-door', 'before pastdoor day', 'That’s {past}’s door over there. {He} died last night.', 'People walk on the other side of the street.', 'I do it too.'],
    ['past-work', 'before pastwork day', 'We are one short today. {pastfull}.', 'They want the same work done all the same.', 'Nobody has said {his} name since morning.'],
    ['past-count', 'before night kin !monk !beggar', 'It took {pastfull} last night.', 'I’ll bar the door and count us. Then I’ll count again.'],
    ['past-jury', 'before !beforekin man !monk !beggar', 'They made twelve of us look at the body. {pastfull}.', 'A beast did it, we said. All twelve. The same words.', 'I don’t know who said them first.'],
    ['long-stool', 'longkin', '{long}’s stool is still by the fire. {He} was my {longas}.', 'I put the wood on it now.', 'It had to be good for something.'],
    ['long-shirt', 'longkin', '{longfull} was my {longas}. I still have {his} blanket.', 'It’s a good one. You could have it.', 'No. I’ll keep it a while yet.'],
    // ---- Gone since a night before, and nobody has found them ----------------------------
    ['astray-key', 'astraykin', '{gone} has our key on {his} belt. My {goneas}.', 'We’ve put the chest against the door instead.', 'If somebody knocks tonight, how do I know it’s {him}?'],
    ['astray-hood', 'astraykin day', 'I’ve walked the whole way my {goneas} goes. Twice.', '{gone}’s hood was on a wall. Somebody had picked it up.', 'I left it there. That’s where {he}’ll look for it.'],
    ['astray-river', 'astray !astraykin day', 'Have you seen {gonefull}? Nobody has.', 'They’re going along the river with poles.', 'The man next door is with them. He took his good boots off first.'],
    ['astray-spade', 'astray !astraykin day !monk !beggar', '{gonefull} has my spade. I went round to ask for it.', 'They thought {he} was with me.', 'I didn’t say any more about the spade.'],
    // ---- The day after: the watch, and what a lantern costs ------------------------------
    ['after-corner', 'morrow day !village !watch !beggar !monk', 'The watch stood at our corner until it was light.', 'Four of them, close together.', 'They asked if they could come in.'],
    ['after-gone', 'morrow !village !watch !monk', 'They’ve taken the watch out of our street.', 'It’s all up by the big houses now.', 'We have one man, and he has a horn.'],
    ['after-asked', 'morrow day !kin !monk !watch !beggar', 'The watch wants to know where everybody was.', 'In bed, I said. They asked who had seen me there.', 'I live alone.'],
    ['after-price', 'morrow day !monk !village', 'A lantern was a penny on Monday. Today it’s four.', 'They had them laid out in rows before it was light.', 'Nobody makes forty lanterns in one night.'],
    ['after-three', 'morrow !monk !beggar !watch', 'We’ve bought one lantern, three houses together.', 'It goes round. A night here, a night there.', 'Tonight it isn’t ours.'],
    ['after-stick', 'morrow day village', 'The steward’s store has lanterns in. It goes on the stick.', 'I said we go to bed when it gets dark.', '“And last night?” he said.'],
    // ---- Hurt, and what they have seen -----------------------------------------------
    ['abed', 'abed', 'My {hurtas} is in bed. It got {hurt} by the side.', 'I held the cloth on it. It’s still coming through.', 'Do you know anybody who can sew?'],
    ['abed-fire', 'abed', '{hurt} is alive. My {hurtas}.', 'I keep the fire high. I keep talking.', 'If I stop, I hear how {he2} breathes.'],
    ['saw-eyes', 'wolf', 'I saw it. {wolfat}.', 'It stopped and looked at me, and I couldn’t move.', 'It knew what I was. That’s what I can’t get rid of.'],
    ['saw-breath', 'wolf', 'It went by me as close as you are.', 'I heard it breathe.', 'My legs haven’t come back yet.'],
    ['saw-pray', 'wolf woman', 'I saw it, and I pulled the door shut.', 'There was somebody else in the street. Knocking.', 'I didn’t open.'],
    ['saw-run', 'wolf man', 'I ran. I had a stick in my hand and I ran.', 'There was a woman behind me.', 'I haven’t seen her since.'],
    ['saw-walk', 'wolf', 'It stood up. On its hind legs, like you and me.', 'Don’t tell me it was a dog.', 'I have been telling myself that all night.'],
    ['body-who', 'body', 'Somebody is lying dead {deadat}.', 'I found them. I shouted, and then I couldn’t stop.', 'Go another way. Please.'],
    ['body-hands', 'body', 'I touched the hand. I thought, he is asleep.', 'You know at once. It’s like touching a table.'],
    ['dead-name', 'dead', 'It’s {deadfull}. They found {him} {deadat}.', 'I have known that face for years.', 'I never asked how {he} was. You don’t, do you?'],
    ['dead-house', 'dead night', '{deadfull} is dead. You heard them shouting.', 'Now somebody has to knock at that house.', 'I’m standing here so that it isn’t me.'],
    ['dead-torn', 'deadeaten', 'Did you see what they put the sheet over? {deadat}.', 'No beast is that hungry. Not in one night.', 'Don’t look, if they lift it.'],
    ['warned', 'warned night', 'Don’t stand about here.', 'It’s been in this street already tonight.', 'Take somebody with you, or go in.'],
    ['warned2', 'warned', 'You hear how quiet it is?', 'They’re all in there, behind the shutters. Listening.', 'Nobody will open. I wouldn’t either.'],
    // ---- One sentence, three mouths ---------------------------------------------------
    ['service-stall', 'boy seller', 'My boy used to sit under this table. {boy}.', 'He’s in service. He’s well placed.', 'What was I saying?'],
    ['service-home', 'boy village', 'I still have the small shoes by the door. They’re {boy}’s.', 'He’s in service. He’s well placed.', 'He will want them when he comes. They will be too small.'],
    ['service-street', 'boy !village !seller', 'I had a boy that age. I have a boy. {boy}.', 'He’s in service. He’s well placed.', 'They told me the name of the house. I had it a moment ago.'],
    ['bowls', 'boy woman', 'I set one bowl too many again.', 'Every evening. I look at it and I start to cry.', 'I couldn’t tell you why.'],
    ['boy-name', 'boy man', 'Somebody in the street called {boy}, and I turned round.', 'I stood there. I didn’t know why I had turned.', 'Say that name again.'],
    ['boy-marks', 'boy', 'There are notches on our door post. So high, and so high.', 'They stop. I run my thumb over the last one.', 'It must be something to do with the wood.'],
    ['boy-carriage', 'boy', 'A carriage came. A warm one, with a curtain.', 'He climbed in by himself. He never looked round.', 'He was always such a loud boy.'],
    // ---- The man who has paid -----------------------------------------------------------
    ['paid', 'paid', '{man} went up to the steward’s about the rent.', 'They sent word that he has paid. All of it.', 'Then why does he not come home?'],
    ['paid-belt', 'paid', 'He put on his good belt to go there. {man} did.', 'You put on your belt when you mean to come back.', 'I wash his other shirt every week.'],
    ['paid-stick', 'paid', 'They gave me our half of the stick. It’s clean. Not one notch.', '{man} couldn’t have paid that in ten years.', 'What did he have that they wanted?'],
    ['paid-ask', 'paid', 'I went up to ask for {man}.', 'The yard smelled of cooking, and the dogs were thin.', '“He has paid,” they said, and shut the gate.'],
    // ---- The carters --------------------------------------------------------------------
    ['wax', 'carter', 'I take letters too, when they fill the cart.', 'Plain wax, and no name on it.', 'Same wax on the next manor. And the one past that.'],
    ['closed', 'carter', 'If a closed carriage comes, I pull over.', 'The horse does it by herself. She shakes until it has gone by.', 'There’s no crest on it. I looked once. I don’t look now.'],
    ['west-gate', 'carter', 'They open the west gate at night for one carriage.', 'For a man with a sick child they don’t open it.', 'I have sat there with one.'],
    ['dogs-cart', 'carter|porter !quiet', 'Every dog in the yard went under my cart last night.', 'Not a sound out of them.', 'Then I heard wheels. Good wheels, with grease on.'],
    ['light-load', 'carter day', 'I took a load of salt up to the steward’s. Six barrels.', 'There isn’t a cow left in that village.', 'What does he salt?'],
    ['north-road', 'carter|merchant', 'It’s the same in every place I stop.', 'The rent goes up, the mill shuts, somebody goes into service.', 'Different lord every time. So they say.'],
    // ---- The village ---------------------------------------------------------------------
    ['counting', 'village', 'The steward cut my stick on Monday. Four for the rent.', 'Then he cut a fifth. “And one for the counting.”', 'I can count to four.'],
    ['osbert', 'village', 'Osbert was born two doors from here.', 'He knows which of us has nothing. That’s why they took him.', 'He doesn’t look at my window when he goes by.'],
    ['mill', 'village', 'The mill is shut until the fine is paid.', 'The whole village pays it. Nobody was told what for.', 'We have grain and no bread.'],
    ['quern', 'village woman', 'They took my hand mill. They broke it on my own step.', 'The lord’s mill, or none.', 'My mother ground with that stone.'],
    ['hood', 'village', 'You have no blue hood either.', 'The crier says honest houses wear them this winter.', 'The steward’s store has them. It goes on the stick.'],
    ['field', 'village day', 'Your strip is wet, Tom. Mine too.', 'Three days a week we’re on the lord’s land, and ours goes under.', 'Then he fines us for the bad harvest.'],
    ['goat', 'village', 'They came for the pig because of the rent.', 'He wrote down half of what she was worth.', 'I raised her in the kitchen. She was warm at night.'],
    ['wall', 'village night !tavern', 'In there they have a wall round them.', 'We have a fence, and a dog that won’t go outside.', 'Bar your door, Tom.'],
    ['lent', 'village woman', 'I can give you half a loaf. Not more.', 'Don’t thank me. Next week it’s you who gives.', 'That’s how we’re all still here.'],
    ['chapel', 'village|gate', 'Four new crosses behind the chapel since harvest.', 'Two of them have nobody under them.', 'We had to put up something.'],
    // ---- The tavern -----------------------------------------------------------------------
    ['inn-quiet', 'tavern', 'It used to be loud in here.', 'Now you hear the door every time it opens. And everybody looks.', 'You looked too.'],
    ['inn-stay', 'tavern night', 'I’m not walking home before it’s light.', 'It’s two hundred steps. I counted them once, for sleep.', 'I’ll sit here.'],
    ['inn-bell', 'tavern', 'When the curfew bell goes, watch them in the town.', 'They all stop. One breath, all of them together.', 'Then they walk on, and nobody has noticed.'],
    ['inn-rider', 'tavern', 'A gentleman sat there, where you are. Young. Good gloves.', 'He paid for all of us and drank nothing.', 'He asked who has sons.'],
    ['inn-notch', 'tavern man', 'I helped to carry a man’s bed out for the steward.', 'I had a notch taken off for it.', 'He watched me do it. He used to sit next to me here.'],
    ['inn-chair', 'tavern', 'Nobody sits on that bench at the end.', 'He isn’t dead. He’s only late.', 'That’s what we say.'],
    ['keeper-ale', 'keeper !quiet', 'Sit down. You needn’t buy anything.', 'I like it better when every bench is full, these nights.', 'The back door isn’t barred. In case you need to know that.'],
    ['keeper-count', 'keeper', 'I count them when they go out of here.', 'In the morning I count who comes back.', 'I wish I had never started.'],
    ['keeper-dues', 'keeper', 'I must buy my ale from the manor, at their price.', 'If I sell less, there is a fine. If I sell more, the rent goes up.', 'Drink slowly.'],
    // ---- The market and the trades ----------------------------------------------------------
    ['stall-late', 'seller', 'I used to pack up after the bell. Now I’m gone long before.', 'Look at them all. They’re watching the sun, not the goods.'],
    ['stall-toll', 'seller', 'I pay for the place, and for the table, and for the weighing.', 'All to the same hall.', 'I sell so that I may stand here.'],
    ['baker-oven', 'baker', 'I may bake in one oven. The lord’s.', 'Every tenth loaf stays there.', 'The steward’s house sends for none. All those people, and no bread.'],
    ['baker-flour', 'baker', 'The flour is half chaff again.', 'Too light, and they fine me. Too dear, and they curse me.', 'Take the heel. It’s from yesterday.'],
    ['fish-river', 'fishwife', 'The men found a shoe in the net. A small one.', 'They threw it back in.', 'I’d have kept it. Somebody will ask.'],
    ['fish-hands', 'fishwife', 'You don’t smell it any more after a year.', 'But I smelled that thing, before I heard it. Wet, and warm.', 'Now I smell it in my own bed.'],
    ['cloth-black', 'merchant', 'I have no black cloth left. Not a yard.', 'I should be glad of it, they tell me.', 'I know all of them. I measured them for their weddings.'],
    ['cloth-big', 'merchant', 'I sold forty blankets to one house. Small ones.', 'Paid at once, and carried off at night.', 'I asked whose they were. I was told not to sell there again.'],
    ['smith-bars', 'smith', 'Bars. All day it’s bars, for windows.', 'The big house wanted bars as well. For the inside.', 'I made them. I have three at home to feed.'],
    ['smith-bolt', 'smith', 'Put your bolt low, not high.', 'I saw a door it had been at. It pushes from below.', 'High bolts only make you feel better.'],
    ['porter-back', 'porter', 'I carry for the hall on Fridays. No pay. It comes off my rent.', 'It never does. But he writes something down.'],
    ['porter-crate', 'porter', 'I carried beds up at a big house. Little ones. Two men to a stair.', 'Not a sound in there. Beds for forty, and not a sound.', 'They paid us double and wrote down our names.'],
    ['dock', 'docker|quay', 'The river gives them back at the bend, two days later.', 'We go down and look before the boats do.', 'It’s better if we find them.'],
    ['washing', 'quay woman', 'There’s a woman who washes further up. Alone.', 'She hangs a man’s shirt out, and in the morning it’s gone.', 'She never asks who has it.'],
    // ---- Those who have nothing, and those who pray --------------------------------------------
    ['beg-see', 'beggar', 'Down here nobody sees you. But you see them all.', 'I see which house the carriage stops at.', 'Next day there is one plate less washed.'],
    ['beg-place', 'beggar', 'Three of us used to sit here.', 'They said that we would be fed, up at the big house.', 'I was slow. My leg. So I’m still here.'],
    ['beg-cold', 'beggar', 'You have nothing either. I can see it.', 'Then sit a moment. It’s warmer with two.'],
    ['beg-word', 'beggar night', 'It went past me. It stopped, and then it went on.', 'I had nowhere to run to. I just sat here.', 'You’re the first to ask.'],
    ['monk-ground', 'monk', 'The ground is hard. We dig mornings and evenings now.', 'I ask for the names. That’s all I can still do.', 'Somebody should have them written down.'],
    ['monk-book', 'monk', 'I went to look in the old book, who was christened here.', 'There are pages cut out. With a good knife.', 'I put it back. I have said nothing until now.'],
    ['monk-bell', 'monk', 'I ring the bell at dusk. I didn’t choose the hour.', 'A letter came, and since then it’s a little later each week.', 'I only pull the rope.'],
    ['monk-door', 'monk night', 'The church is open. Tell anybody who asks.', 'There’s straw on the floor, and a light.', 'Don’t walk there alone.'],
    // ---- Drink ------------------------------------------------------------------------------------
    ['drunk-song', 'drunk', 'There was a song. She sang it to him, to the small one.', 'I have the start of it.', 'Somebody took the rest out of my head.'],
    ['drunk-why', 'drunk', 'They think I drink because I’m merry.', 'Do you see anybody laughing?', 'Go home. If there is somebody there, go home.'],
    ['drunk-saw', 'drunk night', 'I saw two of them in a carriage. Talking.', '“One from this street,” she said. As if it were eggs.', 'I was lying by the wheel. They didn’t even look down.'],
    // ---- Night in the streets -----------------------------------------------------------------------
    ['watch-names', 'watch', 'I know every door in this street, and who is behind it.', 'There are some I don’t knock at any more.', 'Go in now. The bell has gone.'],
    ['watch-light', 'watch', 'No light, no name, and out after the bell. That’s a fine.', 'I haven’t seen you. Walk close to the wall.'],
    ['watch-carriage', 'watch', 'We were told to look at the wall when that carriage passes.', 'So I look at the wall.', 'I have a boy of my own. I look at the wall.'],
    ['night-fine', 'night !tavern !village !away !watch !drunk', 'You should not be out. The bell has gone.', 'If one of us is caught, the whole street pays.', 'Quick now, before somebody opens a shutter.'],
    ['night-water', 'night woman !tavern !beggar', 'I only came out for water. We were dry.', 'I sang on the way there. I didn’t dare to on the way back.', 'Will you stand here until I’m at my door?'],
    ['night-step', 'night !tavern', 'Is there somebody behind you?', 'No. I thought I heard one more step than there were feet.', 'Good night, then.'],
    ['night-work', 'night man !monk !beggar !drunk !watch !tavern', 'I start before it’s light. I have to walk in the dark.', 'If I’m late, they take the whole day off me.', 'So I walk, and I don’t look round.'],
    ['night-kin', 'night kin !village', '{kin} is sitting up for me. My {kinas}.', 'We agreed on a knock. Three, and then one.', 'I won’t tell you more. Forgive me. I don’t know you.'],
    ['night-rain', 'night rain', 'It’s worse when it rains. You hear nothing else.', 'I walk in the middle, where the water runs.', 'By the doors it could be standing anywhere.'],
    // ---- By day ------------------------------------------------------------------------------------------
    ['day-farmer', 'day !village !away', 'You’re from outside the walls. I can tell by the shoes.', 'Be out of the gate before the bell.', 'They won’t open it again for you.'],
    ['day-boy', 'day !village', 'You look in at every door. Who is it?', 'A child?', 'No. Now you say it, I haven’t seen one for weeks.'],
    ['day-sleep', 'day !quiet', 'Nobody sleeps. Look at their faces.', 'You lie there and you listen to the roof.', 'Then it’s light, and you go to work.'],
    ['day-crier', 'day', 'The crier read out whom we should fear.', 'Last month it was the thieves. Now it’s whoever walks at night.', 'He reads what they hand him.'],
    ['day-kin', 'day kin', 'I walk {kin} to work now, and fetch {him3} again. My {kinas}.', 'We used to quarrel all day long.', 'I can’t remember what about.'],
    ['day-letter', 'day man !monk !beggar', 'They sealed the well in our yard. A letter came.', 'No name under it. The men couldn’t say who sent them.', 'So whom do I ask?'],
    ['day-old', 'day old', 'I’m old. I have seen hunger twice, and a flood.', 'You knew what to do, then. You did it together.', 'Now they all shut their doors.'],
    ['day-service', 'day !village !monk', 'My sister’s girl was to go into service. A good house.', 'Her mother hid her with us, and told them she had run off.', 'I should not have told you that. Forget it.'],
    ['day-church', 'church', 'I light one for each of them. I’m at eleven.', 'It’s dear, so many candles.', 'I can’t leave one out.'],
    ['day-gate', 'gate', 'I watch who goes out in the morning and who comes in at dusk.', 'It should be the same number.', 'It hasn’t been since Michaelmas.'],
    // ---- In the wood -------------------------------------------------------------------------------------------
    ['wood-clamp', 'wood', 'The clamp must not go out. Three days yet.', 'So I sit up with it. Then I’d hear it anyway.', 'It walks round us. It never comes to the fire.'],
    ['wood-tracks', 'wood', 'Look at the ground there. By the ditch.', 'It goes on four feet up to the water. And on two from there.', 'I have swept it over. I don’t want to see it.'],
    ['wood-dues', 'wood', 'Every sack I burn, the manor takes one in five.', 'Now they send nobody to fetch it.', 'They’re afraid of the road. They still write it down.'],
    ['wood-hares', 'wood', 'You never saw me here.', 'I set twelve snares. Something had been at all twelve.', 'It didn’t eat them. It only looked.'],
    // ---- Anybody, at any hour -------------------------------------------------------------------------------
    ['any-stick', '!monk', 'My father owed, and I owe the same again.', 'I have never once seen the other half of that stick.', 'It’s safe with him, the steward says.'],
    ['any-kin', 'kin', 'I have {kin} to think of. My {kinas}.', 'So I keep my head down and I pay.', 'You would do the same.'],
    ['any-fine', '!village !monk', 'The whole street was fined for one broken lamp.', 'We never found out who. Now nobody greets anybody.', 'I think that’s what it was for.'],
    ['any-dog', '!monk !beggar', 'Our dog wouldn’t come out from under the bed.', 'She lay there and shook, and out in the street a carriage went by.', 'Only a carriage.'],
    ['any-alone', '!kin !monk', 'There’s nobody waiting for me.', 'I used to think that was the worst of it.', 'Now I think, at least there is nobody to lose.'],
    ['any-look', 'dead|before', 'You have blood on your sleeve.', 'A goat, you say. Yes. It’ll have been a goat.', 'Wash it out with cold water.'],
    ['any-tired', '', 'You look as I feel.', 'Sit down somewhere where people are. Don’t lie down alone.'],
    ['any-hands', 'man', 'With these hands I could always do something about it.', 'Mend it, carry it, hit it.', 'Tell me what I’m to do about this.'],
    ['any-hair', 'woman !beggar', 'I found a tuft of hair on our door. Grey, and coarse.', 'So high up. Higher than you.', 'I burnt it, and said nothing to them.'],
    // ---- Agnes and Wat -----------------------------------------------------------
    ['ag-back-bar', 'agnes back', 'The bar was up until it was light.', 'Then I took it down, in case your hands were full.', 'They’re empty. That’s all right.'],
    ['ag-back-shoes', 'agnes back indoors', 'Shoes off, before you sit.', 'That isn’t our mud. Ours is brown.', 'Stand them by the fire.'],
    ['ag-back-shirt', 'agnes back indoors', 'Your shirt is on inside out.', 'Arms up.', 'There. The lace is gone as well.'],
    ['ag-back-bowl', 'agnes back indoors', 'I kept a bowl for you. It’s under the cloth.', 'I warmed it twice. It’s gone thick.', 'There’s a spoon by the pot.'],
    ['ag-back-well', 'agnes back well', 'I saw you from here, as far off as the bend.', 'I drew one pail more. You’ll want to wash.', 'Do it here, not in the house.'],
    ['ag-both-bowls', 'agnes both table', 'One. Two. Where’s the third?', 'Wat: I’ve got it. There was a spider in it.', 'Rinse it. Then sit down, both of you.'],
    ['ag-both-pot', 'agnes both hearth', 'Tom: What’s in the pot?', 'You were looking at the pot. Say it again.', 'Wat: He wants to know what’s in it!', 'Barley. And half an onion.'],
    ['ag-both-post', 'agnes both indoors', 'Heels to the door post. Stand straight.', 'Wat: I am straight.', 'A finger more than at Michaelmas. I’ll cut it here.', 'Wat: Can I do it?'],
    ['ag-both-stick', 'agnes both indoors notched', 'Rent, four. The oven, two. The mill, one.', 'Wat: That’s seven.', 'Seven. And how many on the stick?', 'Tom: Eight.'],
    ['ag-light', 'agnes', 'Turn a little. To the light.', 'You mumble when you’re tired.', 'Now. Once more.'],
    ['ag-eat', 'agnes', 'You cut your bread up and moved it about.', 'You didn’t eat any. Nor yesterday.', 'I’ve put it by. It’s in the chest.'],
    ['ag-side', 'agnes', 'Your side was cold again. Three nights now.', 'Lie down for an hour, before we eat.', 'I’ll wake you when the pot’s done.'],
    ['ag-roof', 'agnes', 'The roof drips by the bed. I’ve moved the bed.', 'There are two armfuls of straw behind the shed.', 'It’ll want three.'],
    ['ag-hoods', 'agnes', 'The crier was by, about the blue hoods. Wat told me.', 'Three hoods. Three notches, and his one on top.', 'I’ve darned the brown ones.'],
    ['ag-hand', 'agnes', 'Show me your hand. No, the other one.', 'Two of the nails are torn.', 'I’ll put some fat on it when I’ve done this.'],
    ['ag-barley', 'agnes', 'There’s barley for seven days. The rent is in five.', 'After that I’ll have to count again.', 'And Wat needs shoes.'],
    ['ag-osbert', 'agnes indoors', 'Osbert stood in the door while you were out.', 'He asked how old the goat is. Then he looked at her teeth.', 'Put the stick back on its nail. It’s in my way here.'],
    ['ag-goat', 'agnes indoors', 'The goat gave a cup and a half. It was two on Sunday.', 'The cup is Wat’s. The half is yours.', 'It’s on the chest, under the board.'],
    ['ag-ear', 'agnes outside', 'Come on this side of me. This ear’s the better one.', 'The hedge is down, by the ditch. Since the wind.', 'I’ve put a hurdle in the gap. It wants a post.'],
    ['ag-road', 'agnes outside', 'That’s three times you’ve looked down the road.', 'There’s nobody. I looked as well.', 'Walk a bit with me.'],
    ['ag-crack', 'agnes hearth', 'I put two more logs on when you’re out at night.', 'The light comes through the crack in the door.', 'Can you see it from the road?'],
    ['ag-slices', 'agnes table', 'Six slices. Two, and two, and two.', 'The heel is for the morning.', 'Don’t give him yours again. I saw you yesterday.'],
    ['ag-rope', 'agnes draw', 'Take the rope a moment. My hands are cold.', 'It’s eighteen pulls to the top. It was sixteen in spring.', 'Mind, it’s wet. It slips.'],
    ['ag-hush', 'agnes well', 'They stop talking when I come up with my pail.', 'I can see they’ve stopped. I can’t see what it was.', 'You’d tell me, if it was about us.'],
    ['wat-back-stone', 'wat back', 'I heard you at the fence. You always kick that stone.', 'I told Mother it was you.', 'She had the bowl out already.'],
    ['wat-back-leaf', 'wat back', 'You’ve got a leaf in your hair.', 'It’s oak. There’s no oak on our lane.', 'Can I have it?'],
    ['wat-back-ice', 'wat back', 'There was ice on the trough. I got it out whole.', 'I put it by the door for you.', 'It’s gone now. It’s only wet there.'],
    ['wat-back-legs', 'wat back horse', 'I did the horse’s legs while you were gone.', 'They were only lumps before. Feel.', 'That one’s the best. I did it last.'],
    ['wat-back-geese', 'wat back well', 'I was coming to meet you.', 'I’m allowed as far as the well. So I waited at the well.', 'I’ve been here since the geese went over.'],
    ['wat-both-tune', 'wat both', 'Tom: How does it go on, that tune?', 'I don’t know how it stops.', 'Agnes: Is he whistling? Which one is it?', 'The same one, Mother!'],
    ['wat-both-ear', 'wat both horse', 'The ear came off again. I stuck it on with flour.', 'Agnes: Not with flour. How much did you take?', 'One spoon.', 'Agnes: Ask me first. There’s pitch in the shed.'],
    ['wat-both-steps', 'wat both well', 'It’s twenty steps from our door to here.', 'Agnes: Fourteen for me.', 'Do you count the door step?', 'Agnes: Yes. Take the small pail.'],
    ['wat-both-shoes', 'wat both', 'My toes are at the end of these shoes.', 'Agnes: He’s been curling them for a week. I saw it.', 'Tom: I’ll cut the front open.', 'Agnes: Then I’ll sew a bit of sack over it.'],
    ['wat-game', 'wat', 'There’s nobody left for the game. They’ve all gone into service.', 'You need four for it. There’s only me.', 'I throw the ball at the wall. It comes back crooked.'],
    ['wat-hens', 'wat', 'The neighbour’s hens were in our cabbages.', 'Five brown ones, and one with no tail.', 'I chased them out twice.'],
    ['wat-crow', 'wat', 'There’s a crow with one white feather.', 'It sits on the mill when the wheel isn’t going.', 'It’s been there all week.'],
    ['wat-nail', 'wat', 'I found a nail. It’s hardly bent.', 'That’s seven in the box now.', 'If we get a board, we can use them.'],
    ['wat-far', 'wat', 'How far did you go?', 'I’ve been to the mill, with Mother. That’s the most.', 'Mother says I can go to the gate when I’m eight.'],
    ['wat-gloves', 'wat', 'The steward went by. He’s got new gloves.', 'They go up to here.', 'I said good day. He didn’t say anything.'],
    ['wat-tooth', 'wat', 'This tooth moves. Look.', 'If I push it, it lies down flat.', 'The one next to it doesn’t.'],
    ['wat-new-ear', 'wat horse', 'This is the new ear. It’s still too big.', 'I take a bit off, and then I hold it on and look.', 'The first one I cut too short.'],
    ['wat-no-name', 'wat horse', 'He hasn’t got a name yet.', 'He gets it when he has both ears.', 'Don’t tell me one. I’m still thinking.'],
    ['wat-hand', 'wat pail', 'Feel my hand. It’s colder than yours.', 'The cup fell in the pail. I had to get it out.'],
    ['wat-pail-shoe', 'wat pail', 'I can carry it full now. Only not up the step.', 'I change hands at the big stone.', 'It still goes in my left shoe.'],
    ['wat-pail-side', 'wat pail', 'Don’t take it. I’ve got it.', 'You can walk next to me.', 'On that side. This side’s wet.'],
    ['wat-mouse', 'wat indoors', 'There’s a mouse behind the chest.', 'Mother can’t hear it. I can.', 'It goes along the wall, and then it stops.'],
    ['wat-echo', 'wat well', 'If you shout down there, it shouts back.', 'It only does the end of the word.', 'Mother says I have to stand back here.'],
    ['wat-cow', 'wat outside', 'A cart went by with a cow in it, standing up.', 'She looked at me as far as the bend.', 'Nine carts today, with that one.'],
    // ---- The steward: he, the man with the sticks, and the village before he knocks and after ---
    ['osbert-road', 'osbert !homeward', 'Not on the road, Tom. I cut at the door.', 'Agnes will have the sum. She always has.'],
    ['osbert-ditch', 'osbert', 'We took eels out of the lower ditch, you and I.', 'You held the sack.', 'It’s two notches for an eel now.'],
    ['osbert-full', 'osbert', 'Your stick is nearly full, Tom.', 'There’s room on the back.', 'After that we start another.'],
    ['osbert-count', 'osbert !indoors', 'You want to ask me if I can count.', 'I can count, Tom.', 'Let us by.'],
    ['osbert-heel', 'osbert !homeward', 'Your mother used to give me the heel of the loaf.', 'With dripping on it.', 'Whose stick is next?', 'Diggory: This one.'],
    ['osbert-strip', 'osbert', 'Your strip is under water. I saw it from the road.', 'It’s the same all the way down to the mill.', 'The rent stays as it is.'],
    ['osbert-gate', 'osbert', 'You had that face when we broke the mill gate.', 'Our fathers paid for that gate all winter.', 'What is it you want?'],
    ['osbert-hood', 'osbert', 'The crier went past your door twice, Tom.', 'There are blue hoods left in the store.', 'I’ll have one with me next time.'],
    ['osbert-pegs', 'osbert indoors', 'That’s the whole village on that wall.', 'Yours is the third from the left. I don’t have to look.', 'Pull the door to when you go down.'],
    ['osbert-stair', 'osbert indoors', 'You came up the back stair. Everybody does.', 'They stand where you’re standing, and look at the wall.', 'Well, Tom?'],
    ['osbert-over', 'osbert indoors', 'I go over it again when I’m home. Door by door.', 'It’s always right.', 'I’d know if it wasn’t.'],
    ['sticks-home', 'sticks', 'I’m from two villages on.', 'Somebody else carries the sticks there.', 'A man from here, I think.'],
    ['sticks-off', 'sticks', 'I get a notch off for each day I carry.', 'This is the ninth day.', 'I haven’t asked him to show me.'],
    ['sticks-knock', 'sticks', 'He doesn’t like to knock. I do it.', 'Twice, and not hard.', 'You hear them stop talking.'],
    ['sticks-hands', 'sticks', 'It’s hazel. You smell of it afterwards.', 'I wash my hands before I eat.'],
    ['sticks-step', 'sticks', 'I look at the step. Every house has a different one.', 'Yours has a dip on the left, where the water stands.'],
    ['sticks-wife', 'sticks', 'They come to my door on Thursday.', 'I’ll be here with him, so my wife has to do it.', 'I’ve told her where the stick is.'],
    ['due-say', 'duebefore', 'I have the number. I say it over while I split the wood.', 'If I stop, I lose it.', 'Don’t ask me what it is. Not now.'],
    ['due-loaf', 'duebefore', 'Have you half a loaf? Only until he’s been.', 'If the table’s bare, he asks what I live on.', 'You’ll have it back before dark.'],
    ['due-pot', 'duebefore', 'The good pot is under the bed.', 'He doesn’t look under beds. He asks what I cook in.', 'I’ll show him the small one.'],
    ['due-kin', 'duebefore kin', 'We’ve agreed that one of us speaks, and it isn’t me.', 'We went through it twice last night.', 'Somebody will still say too much.'],
    ['due-thumb', 'duebefore old', 'My eyes are bad. I feel the notches with my thumb.', 'I did it this morning, and again just now.', 'It was the same both times.'],
    ['due-apron', 'duebefore woman', 'When they knock, I stay at the hearth.', 'I’m to say good day, and nothing after that.', 'I keep my hands under the apron.'],
    ['due-swept', 'duebefore man', 'I’ve swept the step. I don’t know why.', 'My father swept it too, on the day.'],
    ['due-half', 'duebefore', 'I can’t find our half of the stick.', 'It was on the nail on Sunday.', 'If we don’t have it, he goes by his own.'],
    ['due-hens', 'duebefore', 'If he asks you, I have one hen.', 'You’ve seen two. I know you have.', 'One, Tom.'],
    ['due-shoes', 'duebefore', 'I’ve taken my good shoes off.', 'He looks at the feet first.', 'After that he only looks at the stick.'],
    ['cut-right', 'dueafter opened', '{Owed} for {things}. I had it ready, and it was right.', 'He cut {cut}.', 'I stood in the door so long that the fire went down.'],
    ['cut-feel', 'dueafter onlysum', 'Here, feel it yourself. That’s {cut}.', 'I thought the last one would be smaller.', 'It’s as deep as the others.'],
    ['cut-hood', 'dueafter opened gothood', 'I have a blue hood now.', 'I had a hood. It was brown, and it kept the rain out.', 'I don’t know what I said to him. I must have nodded.'],
    ['cut-knee', 'dueafter opened', 'Last time he asked about my knee. He knew which one it was.', 'Today he didn’t look up from the knife.', 'It’s better. I’d have told him so.'],
    ['cut-shutter', 'dueafter opened', 'Next door they had the shutter open, this much.', 'They saw him cut it. They can count as well as I can.', 'When I looked over there, it was shut.'],
    ['cut-step', 'dueafter opened isaid', 'I said {owed}. He cut {cut}.', 'He stood on the loose step the whole time.', 'I meant to mend it before he came.'],
    ['cut-knew', 'dueafter opened hefirst', 'He said {owed} for {things} before I could.', 'So he knew. He knew that it was {owed}.', 'Then he cut the other one.'],
    ['cut-before', 'dueafter opened old', 'The steward before him turned round to do it.', 'You only heard the knife.', 'Osbert does it in front of you. I look at the hinge.'],
    ['cut-spoon', 'dueafter kin gotspoon', 'We have a pewter spoon now.', 'It lies in the middle of the table.', 'Nobody has eaten with it yet.'],
    ['cut-lock', 'dueafter gotlock', 'He left us a lock for the door. It’s on the stick.', 'You’ve been in there. You’ve seen what there is.', 'I have the key on a string. It’s cold on the skin.'],
    ['cut-held', 'dueafter opened heldit', 'Lower, he said. So I held it lower.', 'You can feel the knife in your fingers.', 'I asked him if I could let go. It’s my own stick.'],
    ['cut-loaf', 'dueafter opened', 'The loaf on my table is next door’s.', 'He looked past me at it, and then at me.', 'He never said a word about it.'],
    ['cut-shoe', 'dueafter opened', 'His man has a hole in his shoe. He stands so that it’s hidden.', 'I nearly asked him in to the fire.', 'Then the knife was out.'],
    ['cut-finger', 'dueafter', 'I went along the row and asked them how many over.', 'Nobody said it. They all held up one finger.'],
    ['cut-floor', 'dueafter', 'It’s only one. I say that every time.', 'Then I laid the old sticks side by side on the floor.', 'I’ve put them back up in the thatch.'],
    ['cut-quiet', 'dueafter kin', 'We haven’t talked about it in there.', 'The stick’s on its nail, and somebody’s stirring the pot.', 'I came out for some air.'],
    ['cut-wall', 'dueafter !opened', 'I stood behind the door the whole time.', 'I heard {owed}, and then I heard the knife.', 'It takes him no longer than slicing bread.'],
    ['cut-cough', 'dueafter !opened', 'I was at the hearth. I held my breath, so as not to cough.', 'He says it quite kindly. “And one for the counting.”', 'The pot had boiled over by the time they went.'],
    ['cut-nail', 'dueafter !opened onlysum', 'I hung it back on the nail, and I counted.', '{Cut}. We’d said {owed} all week.', 'I counted again with the door shut.'],
    ['cut-hens', 'dueafter', 'Next door told him about my hens. I heard it through the wall.', 'They’ll have had a notch off for that.', 'I’d have thought about it too.'],
    // ---- Signs that something is wrong: the fourth bowl, after the bell, the dogs. Nobody says what it is ---
    ['bowl-count', 'bowlwife', 'Count them for me, would you? My eyes are running.', 'Four. Yes. I get four as well.', 'And there’s {One}, and {Two}, and me.', 'I’ll leave it out. It does no harm there.'],
    ['bowl-rim', 'bowlwife', 'This one’s chipped. I turn the chip away, so nobody cuts a lip.', 'We never threw it out. It’s the one for...', 'Wait. It wants a wipe first.'],
    ['bowl-fill', 'bowlwife', 'That one I only fill to here. Any more and it slops over.', '{One}’s I fill to the top. {Two}’s too, and mine.', 'I can smell the pot. I must see to it.'],
    ['bowl-peg', 'bowlwife', 'Mind your knee. There’s a low peg there, by the door.', '{One}’s coat goes on the top one. Then {Two}’s, then mine.', '{One} was going to saw that one off. I wouldn’t let him.'],
    ['bowl-take', 'bowlwife', 'You look hungry. Take the one at the end, it’s nobody’s.', 'No. Not that one. Put it down.', 'Here, have mine. I wasn’t going to finish it.'],
    ['bowl-bed', 'bowlwife', 'Don’t mind my face. I sleep badly.', 'We’re three in the bed. {Two} by the wall, {One}, then me.', 'There’s room, and I still wake up right out on the edge.', 'The straw wants changing.'],
    ['after-word', 'afterbell !beggar !carter !monk !watch', 'And the other two are for the widow at the corner.', 'Loaves. I was telling you about it, wasn’t I?', 'I’ll take them over before she goes to bed.'],
    ['after-pail', 'afterbell woman !beggar', 'I had a full pail. I filled it to the brim at the well.', 'When I got it home it was half empty, and my shoes were wet.', 'It doesn’t leak. It’s nearly new.'],
    ['after-hand', 'afterbell man !beggar !carter !monk !watch', 'My hand’s like ice. I only lifted the latch.', 'Look, it’s left a mark. Right across.', 'I’ll go in and hold it to the fire.'],
    ['after-late', 'afterbell !beggar !carter !monk !watch', 'I’m listening for the bell. It must be nearly time.', 'It has rung? No. I’ve been standing here all the while.', 'I’d have heard it. You hear it in every house.'],
    ['after-cart', 'afterbell carter !village !away', 'I came in by the gate, and nobody got out of my way.', 'I shouted, and pulled the mare round. She nearly trod on a man.', 'Then he moved. He wished me good evening.', 'I’ve left her at the trough. She won’t drink.'],
    ['after-feet', 'afterbell beggar', 'I look at feet all day. I know whose most of them are.', 'When that bell goes I can hear the gutter run.', 'Then they go on, and I pull mine in.'],
    ['dogs-strap', 'dogs carter', 'There’s a dog under there. It isn’t mine.', 'What carriage? I was doing up this strap.', 'It works loose, this one. I do it up all day long.'],
    ['dogs-wheel', 'dogs carter', 'Lay your hand on the wheel. Feel that?', 'That’s not the horse. That’s the dog, leaning on it.', 'Nobody can drive on with it there. I’ll eat my bread.'],
    ['dogs-heels', 'dogs man !carter !beggar !monk !watch', 'It was at my heels all the way from the well.', 'Now look at it. Flat on its belly.', 'I’ll go round by the other street. It’s no further.'],
    ['dogs-dish', 'dogs woman !beggar', 'That’s ours, under the cart. I called him twice.', 'He looked at me, and he stayed where he was.', 'I’ll leave his dish by the door, then.'],
    // ---- Hawise at the river. She says little, and never what she is ---
    ['hawise-feet', 'hawise first', 'Tom: Do I know you?', 'Hawise: No. Don’t step there, I’ve just rinsed it.', 'Hawise: There was mud on the stones this morning. Bare feet, a man’s.', 'Hawise: It has to be clean there, for the sheets.'],
    ['hawise-basket', 'hawise first', 'Mind the basket. There are sixty pieces in that.', 'I can’t stop for you. Say what you want, or sit down.', 'By the bush, there. It’s out of the wind.'],
    ['hawise-road', 'hawise first', 'If you’re looking for the road, it’s up there.', 'You needn’t tell me your name, or where you slept.', 'I’m Hawise. I’m here most days. Some mornings I come late.'],
    ['hawise-eat', 'hawise again', 'Hawise: What have you eaten today?', 'Tom: Bread. Early.', 'Hawise: That won’t do. Eat again before dusk.', 'Hawise: There are two eggs under the cloth there. Take one.'],
    ['hawise-count', 'hawise again', 'If it begins in your hands, put them in cold water.', 'Then count to a hundred. Not fast.', 'If you lose your place, start from one again.'],
    ['hawise-mutton', 'hawise again', 'Meat helps. Raw, if you can keep it down.', 'The steward’s store has mutton. A leg is three notches.', 'Ask for the neck. That’s one, and he’ll think it’s for soup.'],
    ['hawise-rider', 'hawise again', 'A man on a horse stopped here. He asked whose shirts I hang out.', 'He said, “We only want to know.” There was nobody with him.', 'My brother’s, I told him. Don’t come by the road this week.'],
    ['hawise-name', 'hawise again', 'You look up each time a cart goes by.', 'I knew a man who did. One winter he stopped looking.', 'Say the name when you get up, whoever it is. Out loud.'],
    ['hawise-line', 'hawise shirt', 'The shirt’s on the line. The breeches are on the bush. All dry.', 'Put them on back there. I’m looking at the river.', 'Take the coat as well. It’s a long way on that road.'],
    ['hawise-owe', 'hawise shirt', 'Don’t stand there in the wind.', 'Take what’s hanging. It goes on nobody’s stick.', 'If they ask you, you had it from your father.'],
    ['hawise-bucket', 'hawise shirt', 'There’s water in the bucket. Do your hands first. And your neck.', 'Then the shirt. It took me two days to get that one clean.'],
    ['hawise-coat', 'hawise dressed', 'Tom: Whose coat was this?', 'Hawise: He used to bar my door for me, those nights. From the outside.', 'Hawise: It’s thin at the left elbow. He always leaned on that one.'],
    ['hawise-clean', 'hawise dressed', 'Those are too clean for a man from the fields.', 'They look at that, at the gate. Rub some earth on the knees.', 'Not on the shirt. That has to last.'],
    ['hawise-fold', 'hawise dressed', 'Where will you put those tonight?', 'Fold them. Lay them under a stone, up where it’s dry.', 'Somewhere you’ll know again when it’s light.'],
    ['hawise-sweat', 'hawise', 'These are from the big house. Twenty shirts a week, fine cloth.', 'There’s mud on them, and horse hair. No sweat, not even in August.', 'I wash them all the same. They count what comes back.'],
    ['hawise-cuff', 'hawise', 'The steward sends me his own shirts too.', 'There are shavings in the right cuff. From the sticks.', 'More of them this week than last.'],
    ['hawise-stream', 'hawise', 'When the dogs look for something, they come along this bank.', 'They get as far as the stream that comes out of the wood.', 'They lose it there. The men shout at them, and then they all go.'],
    ['hawise-board', 'hawise', 'Eleven winters I’ve washed here. This is my third board.', 'Before that I only washed for the two of us.', 'Hand me that sheet. No, the wet one.'],
  ];
  /* The steward's round, said for all to hear. `hush` is low, while he is near, `before` and `after` what people say to themselves until he has knocked and once he has gone, `opened` only whoever stood in the door; with `mate` at the end to somebody of the same house, with `in` at their own door to those inside; `walk` he to his man on the way, `crier` what his man calls out, `osbert` and `sticks` when they have been asked often enough.
   * `scenes` are what is said at a door: `fits` who can come out there (m a man, y a woman, o an old one), `item` what stays in the house out of the store, and who speaks: O the steward, D his man, H whoever lives there. {cut} is always one more than {owed}. */
  const ROUND = {
    hush: ['Not now. He’s two doors off.', 'Shh. He hears well.', 'Talk about the rain.', 'I was saying... nothing. Good day.', 'That was next door’s knock.', 'Look at your hands, not at him.', 'Go in. Go on in.', 'Walk on. He’s seen us standing here.', 'I’ll tell you when he’s gone.', 'Not so loud. He knows my voice.'],
    before: ['It was right this morning.', 'It can’t be more than last time.', 'I’ll go through it once more.', 'I’m not the one who says it.', 'He hasn’t been to us yet.', 'I won’t thank him this time.'],
    beforemate: ['Not a word about the hens.', 'Keep your hands still when he comes.', 'We don’t say anything. Good day, and that’s all.', 'Don’t go in the doorway.'],
    beforein: ['Say the number. Nothing else.', 'Take the stick down. Have it in your hand.', 'Cover the meal. Put the cloth on it.', 'Don’t thank him this time.', 'The fire’s too high. Take a log off.', 'Say it before he does.'],
    after: ['He never looked in. Not once.', 'There are shavings on our step.', 'More water in the pot tonight.', 'The sum was right. It was right all week.', 'I’ll hang it where I can’t see it.'],
    opened: ['I looked at his boots the whole time.', 'I wished him a good day.', 'I had it all ready to say.', 'My hands were quite still.'],
    aftermate: ['He’s far enough off. You can talk.', 'You said nothing either.', 'Don’t count it again. Not out here.', 'He looked at you, not at me.'],
    afterin: ['Get the pot out again.', 'Turn it to the wall. I don’t want to see it.', 'You can put a log on now.', 'Leave the door open. Let it air.'],
    walk: ['Keep the cloth over them.', 'That one’s done. Put it at the bottom.', 'Knock, and step back.', 'How many hoods are left?', 'There was a pear tree here.', 'Mind the ruts. You’ll drop them.'],
    crier: ['Blue hoods, at the steward’s store.', 'Honest houses wear a blue hood this winter.', 'Wax candles. Honest houses burn wax.', 'Pewter spoons. One for every table.', 'Brass pins, for the collar.', 'A lock for the door. Honest houses have one.', 'Bring nothing with you. It goes on the stick.', 'Ask at the store, or when we knock.'],
    osbert: ['I’ve said it, Tom.', 'You have work to do. So have I.', 'That will do, Tom.', 'Not twice in one day.'],
    sticks: ['I only carry them.', 'I have to keep up with him.', 'He doesn’t like me to stand about.', 'I shouldn’t talk.'],
    things: ['the rent', 'the mill', 'the oven', 'the fine'],
    scenes: [
      { id: 'door-nail', fits: 'm', item: '', say: ['D: The steward. Your half, please.', 'H: It’s here. {Owed}, for {things}.', 'O: {Owed} for {things}.', 'O: And one for the counting.', 'O: That makes {cut}, {name}.', 'H: I’ll hang it back on the nail.'] },
      { id: 'door-eggs', fits: 'o', item: '', say: ['H: {Owed} for {things}. I have eggs towards it.', 'O: Eggs are Friday. It’s {owed}.', 'O: And one for the counting.', 'H: Then I’ll take them in again.', 'O: Friday, {name}.'] },
      { id: 'door-hold', fits: 'y', item: '', got: 'heldit', say: ['O: Is that your half? Hold it for me.', 'H: Like this?', 'O: Lower. {Owed} for {things}.', 'O: And one for the counting.', 'H: Can I let go?', 'O: You can let go, {name}.'] },
      { id: 'door-roof', fits: 'm', item: '', say: ['O: Does it still drip in there, {name}?', 'H: Over the bed. I moved the bed.', 'O: {Owed} for {things}. You have that?', 'H: I have that.', 'O: And one for the counting.', 'D: Here’s your half back.'] },
      { id: 'door-hinge', fits: 'my', item: '', say: ['O: That’s a new hinge.', 'H: It’s the old one. I scraped it.', 'O: It looks new. {Owed} for {things}.', 'H: {Owed}. I have it ready.', 'O: And one for the counting.', 'O: {Cut}. You can shut the door now.'] },
      { id: 'door-quick', fits: 'moy', item: '', say: ['H: {Owed}. For {things}. {Owed}, I counted.', 'O: Let me get the knife out first.', 'H: Yes. I’m sorry.', 'O: {Owed}. You had it right.', 'O: And one for the counting.', 'H: Thank you, Osbert.'] },
      { id: 'door-hood', fits: 'm', item: 'hood', got: 'gothood', say: ['O: {Owed} for {things}, {name}.', 'H: {Owed}. Yes.', 'O: And one for the counting.', 'O: Honest houses have a blue hood this winter.', 'H: The old one still keeps me dry.', 'O: A hood, Diggory. It goes on the stick.', 'D: Here. It’s a wide one.'] },
      { id: 'door-spring', fits: 'o', item: 'hood', got: 'gothood', say: ['H: {Owed} for {things}. I’ve counted it.', 'O: And one for the counting.', 'O: You heard the crier, {name}. A blue hood.', 'H: I thought, perhaps in spring.', 'O: This winter, he said. One, Diggory.'] },
      { id: 'door-wax', fits: 'y', item: 'wax', say: ['O: It’s {owed}, {name}, for {things}.', 'O: And one for the counting.', 'O: What do you burn in there?', 'H: Tallow. And not much of it.', 'O: Honest houses burn wax this winter.', 'D: Two candles. Keep them off the hearth.', 'O: I’ve put them on the stick.'] },
      { id: 'door-spoon', fits: 'mo', item: 'spoon', got: 'gotspoon', say: ['O: I have {owed} here, for {things}.', 'H: I have {owed} too.', 'O: And one for the counting.', 'O: Your spoons are wood, {name}?', 'H: I carve them myself.', 'O: Honest houses have a pewter spoon.', 'O: It’s on the stick. Lay it on the table.'] },
      { id: 'door-lock', fits: 'm', item: 'lock', got: 'gotlock', say: ['D: It wasn’t locked, this one.', 'H: {Owed}, for {things}. I was coming.', 'O: And one for the counting.', 'O: Honest houses have a lock this winter.', 'H: There’s nothing in there.', 'O: It goes on with the rest, {name}.'] },
      { id: 'door-pin', fits: 'my', item: 'pin', say: ['O: {Owed} for {things}. Is that what you have?', 'H: That’s what I have.', 'O: And one for the counting.', 'O: What holds your collar, {name}?', 'H: A thorn. It holds well enough.', 'O: The crier says brass, for honest houses.', 'D: Take it by the thick end. It’s sharp.'] },
      { id: 'door-asks', fits: 'moy', item: 'hood', got: 'gothood', say: ['H: {Owed} for {things}. Here’s my half.', 'O: And one for the counting.', 'H: Is it true, about the blue hoods?', 'O: What did the crier say?', 'H: That honest houses have them.', 'O: That’s what he said, {name}.', 'H: Then I’d better have one.'] },
      { id: 'door-darker', fits: 'mo', item: 'hood', say: ['O: {Owed}, {name}. For {things}.', 'H: I have a blue hood. From the autumn.', 'O: And one for the counting.', 'O: Honest houses wear a darker blue now.', 'H: I’m still paying for that one.', 'O: It goes on beside it.'] },
      { id: 'attwood-1', fits: 'agnes', item: '', owed: 7, things: 'the rent', say: ['O: Agnes. Your half, please.', 'H: Seven. Four, and two, and one.', 'O: Seven. Yes.', 'O: And one for the counting.', 'H: I counted it twice.', 'O: I know, Agnes. It’s eight now. Keep it dry.'] },
      { id: 'attwood-2', fits: 'agnes', item: '', owed: 2, things: 'the oven', say: ['O: She felt that, in the wood. Good day, Agnes.', 'H: Two, for the oven.', 'O: Two. That’s right.', 'O: And one for the counting.', 'H: Look up, Osbert. What did you say?', 'O: Three, Agnes.', 'H: I baked twice.'] },
    ],
  };
  /* What is said aloud where something is wrong. `bowls` she says in this order, `wait` when he asks before they are all on the bench, `others` is somebody who goes by her, `dogs` people beside a cart with dogs under it,
   * `stopped` are pairs: the first half, then the bell and one breath, then the second half out of the same mouth. */
  const SIGNS = {
    bowls: ['One here.', 'Two.', 'Three.', 'And four. Mind, it’s hot.', '{One}. {Two}. Me.', 'That’s three of us.', 'Once more. One, two, three...', 'Whose is this one?', 'I’ll take it in again.', 'No. It can stay there.', 'It’s the smoke.', 'My sleeve’s wet through.', 'Have I called them yet?', 'Come and eat, before it’s cold.'],
    wait: ['Wait. Let me put these down first.', 'A moment. They’re hot.', 'Mind. I need both hands.', 'Not yet. I haven’t got them all out.'],
    others: ['You sit. I’ll fetch the spoons.', 'You’ve been on your feet since dawn.', 'It’s this wind. My eyes run as well.', 'That smells good. What’s in it?', 'Shall I carry that one in for you?', 'Here, take my cloth. It’s dry.'],
    dogs: ['Out of there. Come on. Out.', 'Let it be. It’ll come out.', 'I’m looking at the wheel, that’s all.', 'This rope wants tying again.', 'Have you got your end? Then lift.', 'Stand still, girl. Stand.'],
    stopped: ['That’s two for my sister, and the rest...', 'Goes back in the sack.', 'He came about the roof, and I said...', 'Not before Friday.', 'I told her, if the hem’s still wet...', 'Hang it by the fire.', 'Have you shut the hens in, or...', 'Do I have to go back?'],
  };
  /* Hawise to herself, by what her hands are at; when she has no more to say to him; and when he takes the clothes. */
  const HAWISE = {
    scrub: ['That won’t come out. Again, then.', 'There. It’s going. Cold water, and wait.', 'I can’t feel my thumbs.', 'Still folded, this one. Wash it anyway.', 'Small sheets again. Forty, and not a stain.', 'The water’s colder than yesterday.', 'More ash. This lye’s too weak.', 'Somebody mended this before me. Neat, too.', 'That stays brown. I’ll cut it up for rags.', 'Candle fat on the cuffs. That needs hot water.'],
    wring: ['Twist. Once more. Now it can hang.'],
    hang: ['Nineteen. There were twenty on Monday.', 'Not on the thorns. They pull the thread.', 'Seven from the steward’s. Seven go back.'],
    later: ['I’ve said it. Let me wring this out.', 'Mind your feet. Those are clean.', 'Not now. I have all these to hang.', 'No more today. My hands are cold.', 'Take the other end. Twist it towards you.', 'Go while the road’s empty.'],
    taken: ['Turn the sleeves back. They’re long on you.', 'The lace is new. Don’t pull it.', 'Good. Shoes I haven’t got.'],
  };
  /* The words a talk can ask for. Whoever calls pick() uses these and no others. */
  const TAGS = ['porter', 'carter', 'smith', 'monk', 'beggar', 'drunk', 'baker', 'fishwife', 'merchant', 'wife', 'man', 'woman', 'old', 'seller', 'keeper', 'watch', 'docker', // who he is
    'day', 'night', 'quiet', 'rain', 'warned', 'tavern', 'village', 'market', 'church', 'quay', 'gate', 'away', 'wood', // when and where: `quiet` is the last quiet evening, before all of it, `warned` is a street that has seen the wolf, `away` somebody from the town out in the village
    'kin', 'kindead', 'kingone', 'eaten', 'abed', 'before', 'beforekin', 'pastdoor', 'pastwork', 'longkin', 'astray', 'astraykin', 'morrow', 'wolf', 'body', 'dead', 'deadeaten', 'boy', 'paid', // what he knows: one of his is dead, or only gone; somebody else found dead; `before` last night's dead, whose door is close by, or who did the same work; `longkin` one of his own, longer ago; `astray` gone since a night before and never found; `morrow` there was such a night
    'agnes', 'wat', 'both', 'back', 'indoors', 'well', 'outside', 'hearth', 'table', 'draw', 'horse', 'pail', 'notched', // his own people: which of them, the other one stands near as well, he has only just come home, where they are and what is in their hands
    'opened', 'onlysum', 'hefirst', 'isaid', 'heldit', // whoever stood in the door for the steward; nothing was left there; which of the two said the sum first, or that they said it at all; they held the stick for him
    'osbert', 'sticks', 'homeward', 'duebefore', 'dueafter', 'gothood', 'gotspoon', 'gotlock', // the steward, his man, both on their way home, somebody whose door he has yet to knock on, or has been to, and what he left there
    'bowlwife', 'afterbell', 'dogs', // she who sets one bowl too many, the first minute after the curfew bell, dogs under a cart close by
    'hawise', 'first', 'again', 'shirt', 'dressed']; // she who washes by the river, whether he has spoken to her before, whether the clothes she left out for him still hang there, or he has taken them
  /* Whoever has a part in the story says what is written for him, and nothing that anybody could say. */
  const PARTS = ['agnes', 'wat', 'osbert', 'sticks', 'hawise'];
  /* {mark} in a line: the fact it stands for. {he} {him} {his} are whoever the talk is about. */
  const MARKS = ['lost', 'lostfull', 'lostas', 'place', 'past', 'pastfull', 'pastas', 'long', 'longfull', 'longas', 'gone', 'gonefull', 'goneas', 'deadfull', 'deadat', 'hurt', 'hurtas', 'wolfat', 'boy', 'man', 'kin', 'kinas', 'he', 'him', 'his', 'he2', 'him3', 'owed', 'cut', 'things', 'one', 'two'];
  /* What weighs most on him comes first. */
  const FIRST = ['back', 'first', 'shirt', 'kindead', 'kingone', 'beforekin', 'astraykin', 'abed', 'paid', 'boy', 'wolf', 'body', 'wood', 'bowlwife', 'afterbell', 'dogs', 'duebefore', 'dueafter'];
  const need = TALKS.map((t) => t[1].split(' ').filter(Boolean)), fits = (n, tags) => n.every((w) => (w[0] === '!' ? !tags.includes(w.slice(1)) : w.split('|').some((v) => tags.includes(v))));
  const PRONOUN = { m: ['he', 'him', 'his'], f: ['she', 'her', 'her'] };
  /* Whom {he} means in this talk: one of theirs, last night's dead, one from longer ago, one who has not come back since, or tonight's. */
  const about = (n, f) => (n.includes('kindead') || n.includes('kingone') ? f.lostsex : n.includes('before') || n.includes('beforekin') ? f.pastsex : n.includes('longkin') ? f.longsex : n.includes('astray') || n.includes('astraykin') ? f.gonesex : f.deadsex);
  function fill(i, f) {
    const P = PRONOUN[about(need[i], f)] || PRONOUN.m, more = { he: P[0], him: P[1], his: P[2], he2: (PRONOUN[f.hurtsex] || P)[0], him3: (PRONOUN[f.kinsex] || P)[1] }; let ok = true;
    const by = [], lines = TALKS[i].slice(2).map((l0) => { const [, who, l] = l0.match(/^(?:(Agnes|Wat|Tom|Osbert|Diggory|Hawise): )?(.*)$/); by.push(who || ''); const q = l.replace(/\{(\w)(\w*)\}/g, (m, a, b) => { const k = a.toLowerCase() + b, v = more[k] || f[k]; if (!v) { ok = false; return ''; } return a !== a.toLowerCase() ? v[0].toUpperCase() + v.slice(1) : v; }); return q.replace(/(^|[.!?] )([a-z])/g, (m, a, b) => a + b.toUpperCase()); });
    return ok ? { lines, by: by.some(Boolean) ? by : undefined } : null;
  }
  function pick(tags, facts, used, told, luck) {
    let l = []; const part = PARTS.find((v) => tags.includes(v)); for (let i = 0; i < TALKS.length; i++) { const id = TALKS[i][0]; if (used.includes(id) || (part && !need[i].includes(part)) || !fits(need[i], tags) || (/^service/.test(id) && told.some((q) => /^service/.test(q)))) continue; const q = fill(i, facts || {}); if (q) l.push(Object.assign(q, { id, n: need[i] })); }
    if (!l.length) return null; for (const w of FIRST) { let m = l.filter((q) => q.n.includes(w)); if (!m.length) continue; if (w === 'boy') { const one = m.filter((q) => /^service/.test(q.id)); if (one.length) m = one; } l = m; break; } // the sentence that three mouths say comes before the rest
    const w = l.map((q) => 1 + 2 * q.n.filter((v) => v[0] !== '!').length); let r = luck() * w.reduce((a, b) => a + b, 0), i = 0; while (i < l.length - 1 && (r -= w[i]) >= 0) i++; const { id, lines, by } = l[i]; return by ? { id, lines, by } : { id, lines };
  }
  WW.talks = { pick, TALKS, TAGS, MARKS, PARTS, ROUND, SIGNS, HAWISE };
})(typeof globalThis !== 'undefined' ? globalThis : window);
