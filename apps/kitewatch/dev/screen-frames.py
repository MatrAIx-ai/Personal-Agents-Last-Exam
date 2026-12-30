#!/usr/bin/env python3
# Maintainer script (not run by tests or the verifier; macOS only, as it reads text with the system's Vision framework).
# Screens the picture of every video in the evaluation datasets for titles, logos and other on-screen text, and writes
# dev/dataset/frame-picks.json, which dev/collect-pictures.cjs follows and dev/import-real-catalog.cjs reads for the
# videos left out.
#
# The rule. A video shows its own picture (a Commons file's poster frame, a PeerTube creator's thumbnail) unless that
# picture is text-heavy: recognised text covers 6% of the frame or more, or 8 or more characters stand in lines at least
# 6% of the frame high (a title, a logo's name, a warning). A text-heavy video shows instead whichever of its frames at
# 20%, 40% and 60% (dev/grab-frames.cjs) has the least text and passes the frame rule of collect-pictures (not nearly
# black, flat or one colour); if its own picture still has the least text, it keeps it. Every picture the rule touched
# was then looked at: LOOK below records each verdict that differs from the rule (another frame, or keeping a slide or a
# screencast of the software, which shows the video's real content), and DROP the videos whose every frame is a title,
# logo or warning card, which the catalogue leaves out with that reason.
#
# Usage, from apps/kitewatch (pip install ocrmac pillow):
#   PICTURE_CACHE=<dir> python3 dev/screen-frames.py
import hashlib, json, os, re, sys
from PIL import Image, ImageStat
from ocrmac import ocrmac

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.environ.get('PICTURE_CACHE') or sys.exit('Set PICTURE_CACHE (the picture cache of collect-pictures.cjs).')
FRACTIONS = (20, 40, 60)
AREA, LINE, CHARS = 0.06, 0.06, 8

# Verdicts from looking at each picture the rule touched, where they differ from the rule.
# A fraction: show that frame instead. 'own': keep the video's own picture, only when it shows the video's content (a
# slide of the talk on stage, a screencast, a scene with a subtitle). A designed title card (a title over the creator, a
# logo, a book cover) is never kept by look: with no clean frame, the video goes to DROP.
LOOK = {
    'vid-p-hz6Qu8REqUeTiV663jD3nc': 40,     # the 20% frame is blank white; 40% is the Kdenlive screencast
    'vid-p-mXwmc2BaCLvHGkB59Tsm2e': 40,     # the 20% frame repeats the "Value Map" title card; 40% is the QGIS screencast
    'vid-c182304236': 60,                   # the 20% frame is blurred moving text; 60% shows the cakes the song names
    'vid-c193542463': 'own',                # the 20% and 40% frames are section cards; its own frame is a slide of the talk
    'vid-c196579235': 'own',                # the 40% and 60% frames show a pale mask's face, frightening for a child
    'vid-c177658109': 20,                   # its own frame is a caller's name on black; 20% is a slide with photographs
    'vid-c196182516': 40,                   # its own frame is the closing contact slide; 40% is a slide with the speaker
    'vid-c203791927': 20,                   # its own frame is a poster with a QR code; 20% is a slide of the call
    'vid-p-iJTSYu8XMiem8mMN5hT4b6': 'own',  # its frames are near-black game footage; the frame rule then judges its own picture
    'vid-p-wJMSi5Zi4e5QM2xVq3YLeH': 20,     # 40% is a character's name card; 20% is the animated scene in Blender
    'vid-c159151414': 'own',                # the least-text frame (60%) is too dark for the frame rule; its own frame is the animation with a subtitle
    'vid-p-f2UtR8QaCZYtXrvniD79wG': 20,     # the least-text frame (60%) is a nearly white phone screen; 20% is the QGIS screencast
    'vid-c179863249': 40,                   # the frame shown and 20%, 60% are the "live video feed interrupted" card; 40% is the Earth
    'vid-c187806448': 40,                   # its poster frame is a striped glitch; 40% is Uranus
    'vid-c199774167': 20,                   # its poster frame is a "2022" year card; 20% is a footprint on the Moon
    'vid-c167398159': 20,                   # its poster frame is the "LIMA" title card; 20% is the satellite and its images
    'vid-c185357695': 20,                   # its poster frame is the "LRO" title graphic; the eclipse (40%) is too dark; 20% is the scientist
    'vid-c192302792': 20,                   # its poster frame is the "RAPID AUTONOMOUS SURVEYING" title; 20% is the lunar surface
    'vid-c196580746': 20,                   # its poster frame is a name card over a portrait; 20% is the meadow sketch
    'vid-c196567410': 20,                   # its poster frame is a page of etymology text; 20% is the beets on a board
    'vid-c165400006': 60,                   # its own frame is a text-only question slide; 60% is a slide with an old map
    'vid-p-ub8aWsdfQHEEhedT9BPHBR': 40,     # its own frame and 60% are a terminal of text, 20% is near black; 40% is the slide with the speaker
    # The audit of 2026-12-15 (pictures under the text measure, or kept by it, that show a logo or a wordmark):
    'vid-c188743552': 40,                   # its poster frame is the Artemis logo on a banner; 40% is the rocket rolling out of the Vehicle Assembly Building
    'vid-c188479070': 40,                   # its poster frame is a drawing of JPL's buildings with the NASA logo; 40% is the cloud of atoms
    'vid-c194931624': 20,                   # its own frame names ASTROBOTIC over the lander, 60% INTUITIVE MACHINES; 20% is a spacecraft over the Moon with a short caption line, under the text measure
    # Videos the surplus trim brought in after the fixes of 2026-12-15, looked at:
    'vid-p-2kxCDvfu4c1PBPsUGXaxEb': 20,     # the least-text frame (60%) is a text-only slide; 20% is the lecture's UML class diagram
    'vid-p-fpmTvuYQoaz5QxtQvJq65h': 'own',  # a screencast of the code, with the lecture's note on the string library beside it
    'vid-p-n6eHWPuPBDmaY58qPvCgn8': 'own',  # a screencast of QGIS styling the project's map
    'vid-p-wbMurburPewtTEX5o6RBdu': 'own',  # the talk's slide on stage, with the speaker
    'vid-c188624407': 40,                   # its poster frame and 20% show the America 250 emblem on the boosters, 60% a close-up of it; 40% is Orion atop the rocket
}
# iGEM's video files are on static.igem.org, which answers 403 to every request (its robots.txt too), so no full-size
# frame of an iGEM video can be read. (video.igem.org's storyboard is readable, but its frames are 192x108, too small for
# the page's 480x270 picture, so it is not used.) Each text-heavy one was judged on its own picture: a talk's own frame shows the slide on stage
# with the speakers, and four presentations open on a slide of their work, so these keep it ...
IGEM_OWN = [
    'vid-p-336pViHebGSL6hM6UcpsSB',
    'vid-p-41hPzYZpLZCBR1hGAbKZme',
    'vid-p-74db3qa5HKnjhk72BCeAwG',
    'vid-p-7ZQ7JBG2oY1XhZuBJqxFEk',
    'vid-p-7evM2F15hAyokYwp95fsez',
    'vid-p-7xwRs2Hbp5z7hYNET17hii',
    'vid-p-8vYMQ8oPvHe2bCoc8A4F6o',
    'vid-p-axvbTS5K6yAf48DBVL6sxb',
    'vid-p-bjehQfFPJmjPNqUskqn9tK',
    'vid-p-bqpQRPqk1d33JpgfUXMUcg',
    'vid-p-cUbVkQmGxrC6fMmwhafERC',
    'vid-p-cXkarTR9WGLMNw6WWDF8ba',
    'vid-p-cnzFSDLF5WU8eZb8Hjp3ke',
    'vid-p-dGFTyzSjQH5PdETCkLUB6m',
    'vid-p-ezU5sqTL4poaKsFKhcXtAB',
    'vid-p-h13iRTUMaev2vvGbWRMPZ2',
    'vid-p-ik4HjpKEpFsGWCuVmT95sh',
    'vid-p-ixdPMMMg58Tr9MvNoknz4q',
    'vid-p-jCBZZh8GnW2xwVhdW5Z9Xq',
    'vid-p-jXysnMJjjKjub4LGw7Sqt3',
    'vid-p-jn2xiupFGD6Rihqmk6J4WK',
    'vid-p-kokG53nin76xxcTg5Yxyzi',
    'vid-p-oeo8XuWsMnmJsSEyktwc9H',
    'vid-p-phmXat9VKLjoReKnySvS88',
    'vid-p-psVgjoV6JAQZzP24cFnv4b',
    'vid-p-satnsAx34ZfV4RWF89GcvP',
    'vid-p-srrAH4Jx4GpYu8VZDjjab5',
    'vid-p-vMMiP18YFQXq6j9j4d3xk3',
    'vid-p-wTMHKycCk7YiuChNNtueDJ',
    'vid-p-xcLfYg5bNumsKsNxS9xYVS',
]
LOOK.update({vid: 'own' for vid in IGEM_OWN})
# ... and sixteen presentations open on their project's title or logo card, so they are left out (IGEM_CARDS, below).
IGEM_CARDS = [
    'vid-p-3CDmURgtCJQyA8dGsJDKm7',
    'vid-p-2zUijKDB17zBBNkYj7eGa6',
    'vid-p-3eiHgqt8ekXsahautg36tF',
    'vid-p-6BuDrWBcoWuwLGCT77zT7T',
    'vid-p-84GCWLdW2dh6eUXgqmxS5G',
    'vid-p-bMKPv8uAXuoZBWMBYazSyU',
    'vid-p-dATRxu3daCNFhZuBgzyazp',
    'vid-p-dYa8DimW6dpzFPymFZPS5T',
    'vid-p-fxbjU77UCjTwzSMPJhcHXX',
    'vid-p-mnAPHuu8uuYqWL8SX7zHLM',
    'vid-p-nG1muqXkpBMWHXy9DANyAq',
    'vid-p-pmxJDkmDqgUY7cEYqi2sfq',
    'vid-p-sK5FeJkR3ah3QeARVq7kDz',
    'vid-p-uy18gKf5p4SD4EdHi8vk1o',
    'vid-p-vwait9D2XdxSNVzdtyxYpj',
    'vid-p-vy7Z7oZPzfyrCBZk5QQyqn',
    'vid-p-x3qRBziRZiqzN2mZuqoo42',
]
# Videos whose own picture and every frame tried is a title, logo or warning card: left out, with the reason.
BAD_GAME_IDEAS = 'the Bad Game Ideas title card in its own picture and every frame tried'
DROP = {
    'vid-p-ivPtq8XZzRWVB8eZMzdb2v': BAD_GAME_IDEAS,
    'vid-p-aXpawmVBDTtLooqZXXCqy1': BAD_GAME_IDEAS,
    'vid-p-wuenLMZ19aJgicDJEn2x88': BAD_GAME_IDEAS,
    'vid-p-iU4UApyU6zgkUbfcAqCHpS': 'cast cards in its own picture and every frame tried, each naming an actor beside a photograph of their face',
    'vid-p-jEFxXMu5mt6Gbw18v12Dme': 'the project\'s logo card in its own picture and every frame tried',
    'vid-c159925043': 'an audio teleconference shown over one title card: its poster frame and every frame tried',
    'vid-c191648122': 'an audio piece shown over one title card: its poster frame and every frame tried',
    'vid-p-7sKfBdgcdT46RJZxcsWZCH': 'an audio-only interview shown over the project\'s logo card: its own picture is a title card, and every frame tried the logo',
    'vid-p-qvuGJFbbYHRRJRnyhRMZpR': 'a soundtrack shown over the album\'s logo card: its own picture and every frame tried',
    'vid-c196578855': 'one still picture on a plain pink card with a caption, the same in its poster frame and every frame tried',
    'vid-p-46QPRWpXhHbxVmq7qViAPo': 'its own picture is a designed title card (the title over the creator and the QGIS logo), and its frames at 20%, 40% and 60% are black',
    'vid-p-hZehrbfyf6XqnL3DybfU2x': 'a main title sequence: its own picture and every frame tried is a character card that names the character or its performer',
    'vid-c185608050': 'its own picture is a slide of named portraits with a task force\'s logo, and its frames at 20%, 40% and 60% are text-only slides',
    # The two whose every picture is black (dev/collect-pictures.cjs, notBlack), found when the videos with no picture of
    # 2026-12-16 were given their own dark frames.
    'vid-c160836144': 'a post-production overlay layer of Perpetual Ocean 2 (the equator line and its label on black): its poster frame and every frame tried are black',
    'vid-p-ieCMxgavPMr965rKpETQaf': 'its own picture, the creator\'s thumbnail, is black (mean brightness under 4 of 255, almost no detail), and no other frame of a PeerTube video is read without ffmpeg',
}
# Videos the surplus trim brought in after the content levels of 2026-12-15, whose own PeerTube thumbnail is a designed
# title card (text-heavy by the measure above, and looked at) and for which no frame was taken: left out, and the trim
# brings in the next video, screened the same way, until none fails.
NO_FRAME_TAKEN = "the video's own picture is a designed title card, and no clean frame of it was taken for this build"
DROP.update({vid: NO_FRAME_TAKEN for vid in [
    'vid-p-37kk4u9V5LdntSGKKuRjBN',
    'vid-p-3PD7HDunumrCR1zJKHUVfo',
    'vid-p-9bot67T4Pni3wE5A8piK7P',
    'vid-p-qrZZNTSDgcRSzhdyBvonj3',
    'vid-p-jCVN3FVziPkp77EDfDigNw',
    'vid-p-eAX6dWJRq9iaXurovSrLq6',
    'vid-p-wANFvm4ucZ4MyYE1PsJZDf',
    'vid-p-qGTNGL8D4w6YsacU4vYRHx',
    'vid-p-3GtvEdyCdWmWJoEX4Rai7H',
    'vid-p-vWps7G8qmKvmNbykFzd65Z',
    'vid-p-2kTtY5ezRL6nKUB87e23JJ',
    'vid-p-d29egQjB55VjQap4BrASNK',
    'vid-p-9UXZzcXi97gFZqoUN5XmsJ',
    # 2026-12-16: the title, topic and picture fixes moved the trim, and each video it then brought in with a card for its
    # own picture brought in the next of the same channel. So every PeerTube video outside the seeds had its own picture
    # measured the same way (in the picture cache, read as dev/collect-pictures.cjs reads it), and each text-heavy one was
    # looked at. These are designed title cards (the QGIS for Hydrological Applications book cover with the chapter's
    # title, Kate Making Waves' title cards, Moos-a-dee's lesson cards, Luanti Mod Review title cards, a Lunatics title).
    'vid-p-2zK5eGkgJSMYoxeGboTvv6',
    'vid-p-8HKu3HdVh1fhL7YJTvwSoF',
    'vid-p-um1t9dzXe25Cfndj2xHyo5',
    'vid-p-v4a3bFKYDgxLRn3w32n3pA',
    'vid-p-1FfDPp46WH84ZzejojxymU',
    'vid-p-1SFsv3aibLhWansxrvXsAr',
    'vid-p-2EyhBUQr2c3QGAxg38Lwba',
    'vid-p-37cg8ji2E98UrSG8cqZAvU',
    'vid-p-3Qi82WfKCQKmjbN8Lb1295',
    'vid-p-3ychuYG669sWLrKpjewGgW',
    'vid-p-44gd32qH4okcAYduY7htBY',
    'vid-p-5Ey9TmvcmPAzV9349mNHt7',
    'vid-p-5QEcNSBsBwvSaQf4DPbV6E',
    'vid-p-6Zdhh9MSG31QDWCbXC7qU1',
    'vid-p-79FqSj5RWNVtttdbxnrjgp',
    'vid-p-7tFEanZmrXADCJnWRPvpKe',
    'vid-p-8R11h5oNJzLRZPxTNtXxQy',
    'vid-p-96UGDMvLN5oVZKqar6ce9T',
    'vid-p-9WZgUmMRnHsi5tj6xdA7UD',
    'vid-p-at356yfoa76MJdoZQs2wtu',
    'vid-p-bhvrv9jWKRXoV2NV7JL85K',
    'vid-p-btSSgZXXkk6nhHS1dWPDvE',
    'vid-p-crzh3ANTzNZvYCQRJfXifg',
    'vid-p-dFTvwCnc2WH1EexLL8Wnrx',
    'vid-p-dMgDLqmzikFmTWmCBXgbkE',
    'vid-p-ddG5aHLw47zLSoyonjmXW2',
    'vid-p-dhseMi49EZnn6ZEqAYzNHi',
    'vid-p-eBKrJmqNH7V28gdWK3EZZ1',
    'vid-p-f6TDs8kQ1eo1ThHCEySaPB',
    'vid-p-fbU5LTdvXk7nX1CSVUyrpE',
    'vid-p-foyzfPni4tSaRyxiGmWumc',
    'vid-p-gYuySuQ5RLswyquzRYS1vX',
    'vid-p-hS9SgRYSNzY68rbJ5obEMN',
    'vid-p-hgPMRuAyRwJYW4sggbqPKU',
    'vid-p-hgtkRiGNQxTJ8ibpisTV1g',
    'vid-p-iWfbWR72UvV78Ypz3GVjVj',
    'vid-p-ibrFm1TvfhgJx9Tjz5trB1',
    'vid-p-izqyU89KJkvSi1W7d9syjT',
    'vid-p-krXA615bY65J6VrvxDHey6',
    'vid-p-mEzg7iUm2oDN9JvS8uH6nW',
    'vid-p-mGUefHRzToGASLZvWUk9X5',
    'vid-p-mLffaFAYAVq8jGwHMw2Q91',
    'vid-p-mdKA2zdeyGSKS7ekJhrrFX',
    'vid-p-mqxWzzxX3wo42zVXpmXeFD',
    'vid-p-msC8Am51tHwPSebFSzqrbL',
    'vid-p-n1LuCzNEonCc17NTN3Sov4',
    'vid-p-nfPxXJZgFpzfwLJjTKGeUk',
    'vid-p-ntjDbPHJKAvcDiVW9mWBkC',
    'vid-p-nwgBhwjoE4bFLygPeEjNHx',
    'vid-p-oBF811mSxdhZ6EfRnP4gCR',
    'vid-p-osPpWvvcCQPdFWoujGmaAk',
    'vid-p-pr5ZUqqh1xTph46XomNcAQ',
    'vid-p-q4bUox3hUJXepTREBXf5K4',
    'vid-p-qJ1wTgwXeCUJUxnp93soXa',
    'vid-p-qPDJWig3r2wDoBuXMjbqmB',
    'vid-p-qXMyy7eqa8m7DLDvy8ZeE2',
    'vid-p-qmVqjdzzaBd39W2iJzxkUV',
    'vid-p-rfTEXGo4vC48ZdGZeDDvk5',
    'vid-p-rsA38r2bEHBfaJRYgNidL4',
    'vid-p-sCqHuEjZD6cgiUphkNqVpp',
    'vid-p-sce8BMgk1aqRn8PxVtbGaK',
    'vid-p-sfuS67mH8iC62JmQru9LNh',
    'vid-p-t8yev9siuGCeYPTXhezuKt',
    'vid-p-ta4EN9Zz9LFY8qfT3XQFEo',
    'vid-p-u4z836UbUPxaAW29dBwkUL',
    'vid-p-uiq1ktvH5HV8zRPByBkrvk',
    'vid-p-unxGtUMbn7Vimc2i27hise',
    'vid-p-vjpmUuxdBr6aCAGshxATrY',
    'vid-p-vnyGag6XyiubPXTs9sDa78',
    'vid-p-wrtWnJ4Dz9fd3B96xzP6Ab',
    'vid-p-x5VjtNf6uTnSoHCWejhJMv',
    'vid-p-xpkuZhLTnBEgr18SxkhhF7',
]})
# Talks whose own PeerTube thumbnail is a slide of text beside the speaker, with no frame taken: left out the same way.
TEXT_SLIDE = "the video's own picture is a talk's text slide, and no clean frame of it was taken for this build"
DROP.update({vid: TEXT_SLIDE for vid in [
    'vid-p-5KdysGkPcJgKG51UM7c6Wg',
    'vid-p-c2uJMX5zUn7WmwYzMC9Cgm',
    'vid-p-ebNqFxfD4grCkPTJi5NxYg',
    'vid-p-1SDxkGptX3eCuRwV1zLhnZ',
    'vid-p-2SrRwCv7TAVjgGw9MSgosX',
    'vid-p-2st1caeqhNh5igRCCLrngY',
    'vid-p-44a9cKesgtzu1Jo3FLS5gD',
    'vid-p-4YW3nPdZkpFRXJXbZcBchk',
    'vid-p-4exGxfKxCfxB5xNa9LxuE9',
    'vid-p-5WnahB9tjxxCvVkZZ6cvSF',
    'vid-p-6BktDJMxMjuqZj8DbWm4WD',
    'vid-p-9NAkoWY2RBJUbTFNi6THEK',
    'vid-p-aMDt82LLEqZzf3evXrnxfg',
    'vid-p-bChcJeNmhgmv9SbfWjGTse',
    'vid-p-cCuu4BW2bYBBtQqaHe6DDX',
    'vid-p-cEscN539VKeihxLFmoxryx',
    'vid-p-dbmxHNKmTNcjmrhnZg9xgr',
    'vid-p-ddStj3AwM3LED1jMWrB1vf',
    'vid-p-donUHpWZs6yMaKwLJ5kRUT',
    'vid-p-fpu3WjBQhJhu3kFFbLYxnC',
    'vid-p-goYhArHg41fPvEZKptXZyK',
    'vid-p-gsSeraLZgig1trnGof6hEH',
    'vid-p-gsbfGLtNzhPkw2uQzBXo3y',
    'vid-p-hFg9rEnvE7bDEWRnTYv5pF',
    'vid-p-j4KMk4HjryubK2qxXhFFFp',
    'vid-p-jBkihHn24jdmGpbUJdyGXY',
    'vid-p-jRfbnPG4R9Ndhi3DMBtR7H',
    'vid-p-oaAmQnkRhYqhJ8DPUxwCN8',
    'vid-p-qufbjXGKFzW8Ybk5PAgPoR',
    'vid-p-rj2A3e2X9sXC3pDX1zsYNW',
    'vid-p-tVocMbuYMGp6UrwedHw6RB',
    'vid-p-uGPyREvudjUUbZWKsnqBYy',
    'vid-p-uMfmHvtWgSA4wCFWCAc9Ps',
    'vid-p-uh35JMnjoeYtmkyPFgkuxR',
    'vid-p-umacijyX6sGWYp8nQtExov',
    'vid-p-v8EmmPnZcDYbnHGYvFg1bP',
    'vid-p-vCx5NBCmBvaonsEABzokba',
    'vid-p-vcctyrjabNATdRhLEdhFZ7',
    'vid-p-woigvF6UXx6NmkNrY5eYQY',
]})
# Looked at in the same pass, and kept: their own picture has text by the measure but shows the talk or the work itself (a
# speaker or the room at State of the Map 2026, a map application on screen, a QGIS screencast), not a card or a slide.
LOOK.update({vid: 'own' for vid in [
    'vid-p-6za7ZANFi1BhzgZMoweieu',
    'vid-p-ecdSMePEYCbTxTYqMiZko4',
    'vid-p-kny7zYVRiGPErnrNth9qTX',
    'vid-p-qeeYgQuXJp6MitCTisQrU9',
    'vid-p-sxXXrTfQFygBYeVR7xugPt',
    'vid-p-tvnstRuAHVzJoft1MMUmb7',
    'vid-p-uLUuJqgVzm9LN12hBgkis9',
    'vid-p-wHeaybAxhxf2JxZpXEifED',
]})
DROP.update({vid: 'its own picture is the project\'s title or logo card, and no full-size frame of the video can be read (static.igem.org, which holds the files, refuses requests; the instance\'s 192x108 storyboard frames are too small for the page)' for vid in IGEM_CARDS})


def read(path):
    with open(os.path.join(PKG, path), encoding='utf-8') as f:
        return json.load(f)


def cached(url):
    return os.path.join(CACHE, 'raw', hashlib.sha1(url.encode()).hexdigest()[:20] + '.img')


def own_picture(r):
    # The picture the page shows without a pick, as collect-pictures.cjs chooses it: the PeerTube thumbnail; for a Commons
    # file its poster frame, or, when that fails the frame rule, the first of its frames at one third, two thirds, one
    # half, one sixth and five sixths that passes (each cached by URL).
    thumb = r['source']['thumbnail']
    if r['source']['kind'] != 'commons':
        return cached(thumb)
    poster = cached(thumb.split('?')[0])
    if os.path.exists(poster) and os.path.getsize(poster) and usable(poster):
        return poster
    base = re.sub(r'^https://thumb\.wikimedia\.org', 'https://upload.wikimedia.org', thumb.split('?')[0])
    for f in (1 / 3, 2 / 3, 1 / 2, 1 / 6, 5 / 6):
        later = cached(base.replace('/960px-', '/960px-seek%3D' + str(max(1, int(r['duration_s'] * f))) + '-'))
        if os.path.exists(later) and os.path.getsize(later) and usable(later):
            return later
    return poster


def usable(path):
    # The frame rule of collect-pictures.cjs: not nearly black, not nearly flat, not one colour.
    try:
        im = Image.open(path).convert('RGB')
    except Exception:
        return False
    im.thumbnail((48, 48))
    lum = im.convert('L'); st = ImageStat.Stat(lum)
    bins = {}
    for px in im.getdata():
        k = (px[0] >> 5, px[1] >> 5, px[2] >> 5); bins[k] = bins.get(k, 0) + 1
    return st.mean[0] >= 12 and st.stddev[0] >= 6 and max(bins.values()) / (im.width * im.height) < 0.95


MEMO_FILE = os.path.join(CACHE, 'frames', 'text-measures.json')   # measures already taken, by file, size and time
MEMO = json.load(open(MEMO_FILE)) if os.path.exists(MEMO_FILE) else {}


def text_of(path):
    key = f'{os.path.basename(path)}:{os.path.getsize(path)}:{int(os.path.getmtime(path))}'
    if key not in MEMO:
        boxes = [(t, b) for t, c, b in ocrmac.OCR(path, recognition_level='accurate').recognize() if c >= 0.5]
        MEMO[key] = {'area': round(sum(b[2] * b[3] for _, b in boxes), 4),
                     'big_chars': sum(len(t) for t, b in boxes if b[3] >= LINE),
                     'text': ' | '.join(t for t, _ in boxes)[:160]}
    return MEMO[key]


def heavy(m):
    return m['area'] >= AREA or m['big_chars'] >= CHARS


def main():
    real = {v['video_id']: v for v in read('data/real/videos.json')['videos']}
    ids = set()
    for f in ('data/evaluation/seed.json', 'data/evaluation/joss/seed.json'):
        ids |= {v['video_id'] for v in read(f)['videos']}
    ids |= {e['payload']['video_id'] for e in read('data/evaluation/events.json') if e['operation'] == 'video.publish'}
    ids = sorted(i for i in ids if i in real and real[i]['source'].get('thumbnail'))
    picks, kept, waiting = {}, {}, []
    for n, vid in enumerate(ids):
        own = own_picture(real[vid])
        if not os.path.exists(own) or not os.path.getsize(own):
            waiting.append(vid); continue
        m = text_of(own)
        if not heavy(m) and vid not in LOOK:
            continue
        tried = {'own': m}
        for pct in FRACTIONS:
            f = os.path.join(CACHE, 'frames', f'{vid}-{pct}.jpg')
            if os.path.exists(f) and os.path.getsize(f) and usable(f):
                tried[str(pct)] = text_of(f)
        if len(tried) == 1 and vid not in DROP and LOOK.get(vid) != 'own':
            waiting.append(vid); continue
        best = min(tried, key=lambda k: (tried[k]['area'], tried[k]['big_chars'], k != 'own'))
        verdict = LOOK.get(vid)
        at = str(verdict) if verdict is not None else best
        if vid in DROP:
            continue
        # The file keeps the two measures of each picture tried, not the words read (a frame may show a speaker's screen).
        measures = {k: {'area': m['area'], 'big_chars': m['big_chars']} for k, m in tried.items()}
        if at == 'own':
            kept[vid] = {'text': measures, 'by': 'look' if verdict else 'rule'}
        else:
            picks[vid] = {'at': int(at) / 100, 'by': 'look' if verdict else 'rule', 'text': measures}
        if n % 100 == 0:
            print(n, '/', len(ids), file=sys.stderr)
    out = {'schema': 'kitewatch.frame-picks.v1',
           'rule': ('A video shows its own picture (a Commons file\'s poster frame, a PeerTube creator\'s thumbnail) unless recognised '
                    'text covers 6% of it or more, or 8 or more characters stand in lines at least 6% of its height; such a video shows '
                    'whichever of its frames at 20%, 40% and 60% has the least text and passes the frame rule, and keeps its own '
                    'picture if that has the least. Each picture the rule touched was looked at: "by": "look" marks a verdict that '
                    'differs from the rule; dropped lists the videos whose every frame is a title, logo or warning card.'),
           'screened': len(ids) - len(waiting), 'text_heavy': len(picks) + len(kept) + len([d for d in DROP if d in ids]),
           'picks': picks, 'kept_own': kept, 'dropped': DROP}
    with open(MEMO_FILE, 'w') as f:
        json.dump(MEMO, f)
    with open(os.path.join(PKG, 'dev/dataset/frame-picks.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, indent=1, ensure_ascii=False); f.write('\n')
    print(json.dumps({'screened': out['screened'], 'picks': len(picks), 'kept_own': len(kept), 'dropped': len(DROP), 'waiting': len(waiting)}))
    if waiting:
        print('Not yet screened (no picture or frames in the cache): ' + ' '.join(waiting), file=sys.stderr)


main()
