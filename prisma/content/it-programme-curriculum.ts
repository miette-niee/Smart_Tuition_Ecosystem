export interface LessonImageSeed {
  src: string;
  title: string;
  description: string;
}

export interface LessonSeed {
  title: string;
  body: string;
  images?: LessonImageSeed[];
}

export interface ModuleSeed {
  name: string;
  description?: string;
  lessons: LessonSeed[];
}

export interface LevelSeed {
  name: string;
  description?: string;
  modules: ModuleSeed[];
}

export const IT_PROGRAMME_CURRICULUM: LevelSeed[] = [
  {
    name: "Level 1 — Computer Basics",
    description: "The everyday words and parts every computer user runs into, explained from zero.",
    modules: [
      {
        name: "Module 1 — What Is a Computer?",
        lessons: [
          {
            title: "What Is a Computer, Really?",
            body:
              "A computer is a machine that takes in information, follows instructions, and produces a result. That's it — everything else is detail.\n\n" +
              "When you type a message, the computer takes your keystrokes (the information), follows the instructions in the messaging app (how to turn keystrokes into text on screen, and later send it), and produces a result (a message your friend receives).\n\n" +
              "The \"instructions\" a computer follows are called software — the apps and programs you open. The physical parts you can touch — the screen, the case, the keyboard — are called hardware. You need both: hardware with no software is just an expensive box that does nothing, and software can't run without hardware to run on.\n\n" +
              "For example: think about a calculator app. The hardware is your phone's screen and its processor. The software is the calculator app itself — the set of instructions that says \"when the person taps the '+' button after two numbers, add them together and show the result.\" Without the app (software), the phone (hardware) has no idea what tapping numbers on a screen is even supposed to mean.\n\n" +
              "Imagine this scenario: you buy a brand-new laptop, fresh out of the box, with absolutely nothing installed on it — no apps, no operating system, nothing. Even though every physical part works perfectly (screen lights up, keys click, fan spins), the laptop can't actually do anything useful yet — no web browsing, no documents, nothing — because it has no software telling the hardware what to do. That's the hardware/software relationship in one picture.",
          },
          {
            title: "Types of Computers You Use Every Day",
            body:
              "\"Computer\" doesn't just mean the desktop tower under a desk. You use several kinds of computers every day, and they all work the same basic way underneath:\n\n" +
              "Desktop computer — a case that sits on or under a desk, connected to a separate monitor, keyboard and mouse. Easy to upgrade, not portable.\n\n" +
              "Laptop — a computer with the screen, keyboard and all its parts built into one portable case. Trades some power for the ability to carry it anywhere.\n\n" +
              "Smartphone — a pocket-sized computer, controlled by touching the screen instead of a mouse and keyboard. It makes calls, but it's really a small, powerful general-purpose computer.\n\n" +
              "Tablet — sits between a laptop and a phone: touch-controlled like a phone, but with a bigger screen closer to a laptop's.\n\n" +
              "All four run software, store files, and connect to the internet — they just differ in size, portability and how you control them.\n\n" +
              "For example: imagine you write the exact same short essay three ways — typed on a desktop at home, typed on a laptop at a café, and typed with your thumbs on a smartphone on the bus. In every case you're doing the same fundamental thing (running word-processing software, typing characters, saving a file) — the computer underneath is just a different shape and size to fit where you're using it.\n\n" +
              "Imagine this scenario: a family has one desktop in the study, a shared laptop for schoolwork, and each parent has their own smartphone. The same email account can be checked on all three — because \"checking email\" isn't tied to one physical machine, it's software (the email app or website) running on whichever piece of hardware happens to be closest to hand at the time.",
          },
        ],
      },
      {
        name: "Module 2 — Meet Your Peripherals",
        lessons: [
          {
            title: "What Is a Peripheral?",
            body:
              "A peripheral is any piece of hardware that connects to a computer from the outside, rather than being built into its main case. \"Peripheral\" just means \"around the edge\" — the same word used for something on the outer edge of an area.\n\n" +
              "Peripherals split into two kinds, based on which direction the information flows:\n\n" +
              "Input devices send information INTO the computer — you use them to tell the computer what to do. A mouse and a keyboard are the two most common examples.\n\n" +
              "Output devices send information OUT of the computer, for you to see, hear or hold. A monitor and a printer are the two most common examples.\n\n" +
              "Some peripherals do both at once — a touchscreen, for example, is an output device (it shows you a picture) and an input device (you touch it to make choices) in the same piece of hardware.\n\n" +
              "For example: picture a desktop computer at an internet café. The tower itself (with the CPU, RAM and storage inside) does all the \"thinking.\" Everything the customer actually touches or looks at — the monitor, the keyboard, the mouse, the headset — is a peripheral plugged into that tower. Unplug all of them and the tower is still \"a computer,\" it's just one nobody can see or control any more.\n\n" +
              "Imagine this scenario: your mouse stops working right before an important video call. The computer itself hasn't broken — its brain (the CPU) is running perfectly fine — but without an input device to click \"Join Meeting,\" you can't actually tell it what you want it to do. That's the difference a peripheral makes: it's not the thinking part, but without it you can't get information in or out.",
          },
          {
            title: "Input Devices — Mouse, Keyboard and More",
            body:
              "Mouse — a handheld device you slide across a desk to move a pointer (an arrow) around the screen. Clicking its buttons selects things or triggers actions. A mouse is how you \"point and click.\"\n\n" +
              "Keyboard — a set of buttons (keys), one for each letter, number and symbol, plus special keys like Enter and Shift. Pressing a key sends that character to whatever app is active, or triggers a command (like Ctrl+C to copy).\n\n" +
              "Touchpad — a small flat rectangle on a laptop, usually below the keyboard, that does the same job as a mouse: you slide a finger across it to move the pointer, and tap or press it to click.\n\n" +
              "Webcam — a small camera, often built into the top of a laptop screen or monitor, that sends video into the computer — used for video calls.\n\n" +
              "Microphone — captures sound (usually your voice) and sends it into the computer, used for calls, voice messages and voice commands.\n\n" +
              "For example: when you're on a video call with a friend, at least three input devices are working at once without you thinking about it — the webcam capturing your face, the microphone capturing your voice, and the keyboard or mouse you use to click \"mute\" or type in the chat box. Each one is quietly turning something in the real world (light, sound, a finger movement) into information the computer can use.\n\n" +
              "Imagine this scenario: you're typing an essay and your mouse suddenly stops responding, but your keyboard still works fine. You can keep typing text just fine — but you can't click a button, open a new tab, or select a menu item, because the keyboard and mouse are two separate input devices doing two separate jobs. One going down doesn't take the other with it.",
          },
          {
            title: "Output Devices — Monitor, Printer and Speakers",
            body:
              "Monitor (or screen/display) — shows you everything the computer is doing: windows, text, images, video. On a laptop or phone, the screen is built in; a desktop computer connects to a separate monitor with a cable.\n\n" +
              "Printer — takes a document or image from the computer and reproduces it on paper. Most home printers connect over Wi-Fi now, not just a cable.\n\n" +
              "Speakers — turn the computer's audio signal into sound you can hear. Built into laptops and phones; often separate boxes plugged into a desktop.\n\n" +
              "Headphones — like speakers, but worn over or in your ears so only you hear the sound. A headset adds a microphone, combining an output device and an input device in one.\n\n" +
              "For example: imagine printing out a school assignment. You type the essay (input, via keyboard), the computer processes and formats it, and then two output devices fire in sequence — the monitor shows you a preview so you can check it looks right, and then the printer produces the physical page. Same document, two completely different output devices doing two completely different jobs with it.\n\n" +
              "Imagine this scenario: you're watching a movie on your laptop late at night and don't want to wake anyone up, so you plug in headphones instead of using the built-in speakers. The video itself (the output going to the monitor) doesn't change at all — you've simply swapped which output device is handling the audio, from speakers everyone in the room can hear to headphones only you can hear.",
          },
        ],
      },
      {
        name: "Module 3 — What's Inside the Box",
        lessons: [
          {
            title: "The CPU — Your Computer's Brain",
            body:
              "The CPU (Central Processing Unit) is the part of the computer that actually does the thinking — it carries out the instructions every piece of software gives it, millions of times per second.\n\n" +
              "A useful comparison: if the computer is a kitchen, the CPU is the chef. Recipes (software) tell the chef what to do, ingredients (data) are what the chef works with, and the chef (CPU) is what actually performs each step.\n\n" +
              "A \"faster\" computer usually means a CPU that can carry out more instructions per second, so everything — opening apps, loading web pages, running calculations — happens more quickly. It's a small chip, usually just a few centimetres across, sitting on the computer's main circuit board (the motherboard).\n\n" +
              "For example: when you open a big spreadsheet with thousands of rows and ask it to add up a column of numbers, it's the CPU doing every single addition, one after another, at incredible speed — you just see the final total appear almost instantly. A slower or older CPU would still get the right answer, it would just take a noticeably longer moment to finish all those calculations.\n\n" +
              "Imagine this scenario: two laptops that look identical on the outside — same screen size, same keyboard — but one has a much older, weaker CPU than the other. Open the exact same 20 browser tabs on both, and the older one starts to feel sluggish, apps take longer to open, and everything feels like it's \"thinking\" before responding — because its chef (CPU) simply can't get through the same pile of instructions per second that the newer one can.",
          },
          {
            title: "RAM vs Storage — What's the Difference?",
            body:
              "These two get mixed up constantly, but they do very different jobs.\n\n" +
              "RAM (Random Access Memory) is short-term, working memory. It holds whatever the computer is actively using right now — the apps you have open, the document you're editing. RAM is fast, but it's wiped clean every time the computer turns off — nothing in RAM survives a restart.\n\n" +
              "Storage (a hard drive or SSD) is long-term memory. It holds everything that needs to stick around: your files, photos, installed apps, and the operating system itself. Storage is slower than RAM, but it keeps everything even when the power is off.\n\n" +
              "A kitchen comparison again: RAM is the counter space you're actively working on right now — small and cleared off between meals. Storage is the pantry — bigger, slower to search through, but where everything lives between meals.\n\n" +
              "For example: you write a school report in a word processor for two hours, but the power suddenly goes out before you hit Save. Everything you typed is gone — because while you were working, it only existed in RAM (the temporary counter space), and RAM empties the instant the power cuts. If you HAD clicked Save at some point, that saved version would still be there afterward, safely written to storage (the pantry) instead.\n\n" +
              "Imagine this scenario: a computer with a huge amount of storage (say, 1000GB) but only a small amount of RAM can still feel slow and laggy when you have many apps open at once — because storage space isn't what determines how many things it can actively juggle right now; RAM is. It's like having an enormous pantry but only a tiny counter to actually cook on — the pantry being full doesn't help if there's nowhere to lay out what you're working on this very minute.",
          },
        ],
      },
    ],
  },
  {
    name: "Level 2 — Getting Connected",
    description: "How your computer talks to other computers, and how to do it safely.",
    modules: [
      {
        name: "Module 1 — The Internet and Wi-Fi",
        lessons: [
          {
            title: "What Is the Internet?",
            body:
              "The internet is a giant network of computers around the world, all connected together and able to send information to each other. No single company or computer \"is\" the internet — it's the connections between millions of computers that makes it work.\n\n" +
              "When you open a website, your computer sends a request out over that network to another computer somewhere else in the world (called a server), asking for the page. That server sends the page's information back, and your browser turns it into the page you see.\n\n" +
              "A useful distinction: the World Wide Web (websites you visit with a browser) is just one thing that runs on top of the internet. Email, video calls and app updates all use the same underlying internet, in different ways.\n\n" +
              "For example: when you search for something and tap a result, in the fraction of a second before the page appears, your phone has sent a request across the internet — possibly to a server on the other side of the world — and received the page's content back. It feels instant, but it's really a genuine round trip across a huge physical network of cables, routers and servers.\n\n" +
              "Imagine this scenario: you send a photo to a friend in another country through a messaging app. That photo doesn't teleport — it travels as data through your Wi-Fi, into your internet provider's network, across undersea cables or satellite links between countries, into your friend's provider's network, and finally to their phone over their own Wi-Fi or mobile data. All of that happens in a second or two, which is exactly why the internet feels like magic even though it's really just a very, very well-built network of physical connections.",
          },
          {
            title: "What Is Wi-Fi?",
            body:
              "Wi-Fi is a way for devices to connect to the internet wirelessly — using radio signals instead of a cable. The name isn't actually short for anything official (it's often assumed to mean \"Wireless Fidelity,\" but that's just a backronym invented after the fact) — it's simply a brand name for a wireless networking standard that stuck.\n\n" +
              "You'll usually spot Wi-Fi through its icon: a dot with curved lines fanning out above it, like sound waves — you'll see it in your phone or laptop's status bar when connected.\n\n" +
              "To connect, a device needs two things: the network's name (called the SSID — for example, \"HomeWiFi\") and its password. Once connected, the device can send and receive internet traffic through the air, usually within about 30–50 metres of the router, depending on walls and interference.\n\n" +
              "For example: walk from your living room (near the router) to your bedroom on the far side of the house, and you might notice your video call gets choppier or your download slows down — not because the internet itself changed, but because the Wi-Fi radio signal has to pass through more walls and gets weaker the further it travels from the router.\n\n" +
              "Imagine this scenario: you visit a friend's house and your phone shows a list of nearby Wi-Fi networks — \"NeighborA_5G\", \"HomeWiFi\", \"CoffeeShopGuest\" — even though you're only in one house. Every router within radio range broadcasts its own network name, whether or not you're allowed to join it; that's why entering the correct password matters — it's what actually lets you use a particular network, not just see that it exists.",
          },
          {
            title: "What Is a Router?",
            body:
              "A router is the small box — usually with a few blinking lights and one or more short antennas — that creates your Wi-Fi network and connects your home to the wider internet.\n\n" +
              "Its job has two parts. First, it takes the single internet connection coming into your home (from a cable or phone line) and shares it between every device you own — your phone, laptop, smart TV — all at once. Second, it broadcasts the Wi-Fi signal those devices connect to wirelessly.\n\n" +
              "It's easy to confuse with a modem, the device that actually connects your home to your internet provider's network. Many homes today have a single combined box doing both jobs, but they're technically separate: the modem gets you \"onto the internet,\" and the router shares that connection around your home over Wi-Fi and cables.\n\n" +
              "For example: a household with five people — each with a phone, plus a shared laptop and a smart TV — only pays for ONE internet connection coming into the house, yet all seven devices can be online at the same time. That's the router's doing: it takes that one incoming connection and splits/shares it across every connected device, seamlessly, without anyone having to think about it.\n\n" +
              "Imagine this scenario: your Wi-Fi suddenly stops working across the whole house — every device, all at once. The most common first fix technicians suggest is \"unplug the router, wait ten seconds, plug it back in\" — because the router is a small computer of its own, running its own little program, and just like any computer it can occasionally get stuck and need a restart to clear whatever went wrong.",
          },
        ],
      },
      {
        name: "Module 2 — Staying Safe Online",
        lessons: [
          {
            title: "Strong Passwords and Account Safety",
            body:
              "A password is what proves it's really you logging into an account, so anyone who guesses or steals it can pretend to be you. A weak password (like \"123456\" or your own name) can be guessed by a computer trying thousands of options per second.\n\n" +
              "A strong password is long (aim for 12+ characters), and not something a stranger could guess about you (not your birthday, pet's name, or the word \"password\"). Mixing in a random word or two you can remember, rather than trying to memorise total nonsense, usually works well.\n\n" +
              "Two more habits matter as much as password strength itself: never reuse the same password across multiple important accounts (so one leaked password doesn't unlock everything else), and turn on two-factor authentication where it's offered — a second check, usually a code sent to your phone, that stops someone logging in with just your password alone.\n\n" +
              "For example: imagine a website you signed up for years ago gets hacked, and the attackers get a list of everyone's email and password. If you reused that same password on your email and banking accounts too, the attackers now have a way into those as well — even though your email and bank were never hacked directly. That single act of reusing a password is what turns one small leak into a much bigger problem.\n\n" +
              "Imagine this scenario: someone gets hold of your email password somehow, but you have two-factor authentication turned on. When they try to log in, the account also asks for a code that gets sent straight to YOUR phone — which they don't have — so the correct password alone isn't enough to get them in. That's exactly the extra layer two-factor authentication is designed to add.",
          },
          {
            title: "Spotting a Scam or Phishing Message",
            body:
              "Phishing is a message — usually an email or text — pretending to be from someone trustworthy (your bank, a delivery company, even a friend) to trick you into clicking a link, giving up a password, or sending money.\n\n" +
              "A few reliable warning signs: it creates urgency (\"Your account will be closed in 24 hours!\"), it asks you to click a link and log in, or it asks for information a real company would never need by message (like your full password or bank PIN).\n\n" +
              "The safest habit: if a message claims to be from your bank or a service you use, don't click its link — open your browser and go to the site directly yourself, the way you normally would. If it's real, you'll see the same thing there. If in doubt, it costs nothing to just not click.\n\n" +
              "For example: you get a text saying \"Your parcel could not be delivered, click here to reschedule and pay a small redelivery fee.\" Real delivery companies almost never ask for a card payment through a text link like this — the message is deliberately designed to make you act fast without thinking, which is exactly the urgency trick phishing relies on.\n\n" +
              "Imagine this scenario: a message arrives that looks exactly like it's from your school or tuition centre, asking you to \"confirm your login\" through a link. Instead of clicking it, you open your browser separately and log into the school portal the normal way you always do — and everything looks completely fine, no warning, nothing to confirm. That mismatch (a suspicious urgent message vs. a completely normal-looking real account) is often the biggest clue that the message itself, not your account, was the fake one.",
          },
        ],
      },
    ],
  },
  {
    name: "Level 3 — Working With Your Computer",
    description: "The everyday software concepts behind using any computer.",
    modules: [
      {
        name: "Module 1 — Operating Systems",
        lessons: [
          {
            title: "What Is an Operating System?",
            body:
              "An operating system (often shortened to \"OS\") is the main piece of software that manages the whole computer and lets every other app run. It's the layer between the hardware and everything you actually do with the computer.\n\n" +
              "The operating system is what draws your desktop, shows your files, connects to Wi-Fi, and lets multiple apps run at once without them interfering with each other. Every app you open — a browser, a game, a word processor — runs on top of it and relies on it for things like showing windows on screen or saving files to storage.\n\n" +
              "Common operating systems include Windows and macOS on desktops and laptops, and Android and iOS on phones. They all do the same core job — managing the hardware and running apps — with different looks and details.\n\n" +
              "For example: when you have a music app playing in the background while you browse the web and get a notification pop up, all three things are happening at once without crashing into each other — the music doesn't stop when you switch tabs, the notification doesn't freeze the browser. That's the operating system quietly juggling multiple programs at the same time, giving each one its fair share of the CPU and screen.\n\n" +
              "Imagine this scenario: you buy a new phone and set it up for the first time. Before you've installed a single app of your own, it already has a working home screen, a working clock, a way to adjust volume and brightness, and a way to connect to Wi-Fi. All of that is the operating system itself, already running — every app you add afterward is built on top of that foundation, not instead of it.",
          },
        ],
      },
      {
        name: "Module 2 — Files, Folders and Formats",
        lessons: [
          {
            title: "Understanding Files and Folders",
            body:
              "A file is a single saved item on your computer — a document, a photo, a song. A folder (sometimes called a directory) is a container that holds files, or even other folders, to keep them organised.\n\n" +
              "Think of it like a filing cabinet: folders are the labelled drawers and dividers, files are the individual sheets of paper inside them. You could dump every paper into one giant pile, but folders — organised by subject, date, or project — make things findable again later.\n\n" +
              "Every file also has a location, called its path — a description of exactly which folder (inside which folder, inside which folder) it lives in. \"Documents > Photos > Holiday\" is a path, the same way a street address tells you exactly where a building is.\n\n" +
              "For example: imagine you take photos on three different family trips over a year and just leave all of them dumped into one giant folder with hundreds of files. Six months later, finding \"that one photo from the beach\" means scrolling through everything. If instead you'd made three folders — \"Trip to the Beach\", \"Trip to Grandma's\", \"School Trip\" — you'd know exactly where to look in seconds.\n\n" +
              "Imagine this scenario: your teacher asks you to submit your essay, and you save it, but later you can't find it anywhere. Understanding folders and paths is exactly what solves this — if you know you saved it into \"Documents > School > English\", you can go straight there instead of guessing. A computer never actually \"loses\" a file; it's almost always sitting exactly where it was saved, in a folder path you just don't remember yet.",
          },
          {
            title: "Common File Types You'll See",
            body:
              "Every file has a type, usually shown by the letters after the dot at the end of its name (called the extension) — that's how the computer knows which app should open it.\n\n" +
              ".docx or .pdf — documents, made of text (a PDF is designed to look the same on any device, which is why it's used for anything meant to be printed or shared as-is).\n\n" +
              ".jpg or .png — images and photos. JPG is common for photos; PNG is common for graphics like logos, since it keeps sharper edges and supports transparency.\n\n" +
              ".mp3 — audio, like music or a voice recording.\n\n" +
              ".mp4 — video, combining moving images and sound in one file.\n\n" +
              "You don't need to memorise every extension that exists — just recognise that the letters after the dot are a signal of what kind of content is inside, and which app is likely to open it.\n\n" +
              "For example: if you try to open a file named \"holiday.mp4\" using a photo-viewing app, it won't work properly — the app expects a still image, not a video with sound and motion. The extension \".mp4\" is the clue that tells the computer (and you) that this file needs a video player instead, not a photo viewer.\n\n" +
              "Imagine this scenario: a friend emails you a file called \"report.docx\" and you don't have a word-processing app installed to open it. Renaming the file to \"report.pdf\" would NOT actually turn it into a real PDF — the extension is just a label, not a magic converter — the file's actual content stays a Word document underneath, so you'd still need the right app, or an actual conversion tool, to open or convert it properly.",
          },
        ],
      },
    ],
  },
  {
    name: "Level 4 — Your First Steps in Programming",
    description: "A gentle first look at what programming actually is, before writing any real code.",
    modules: [
      {
        name: "Module 1 — What Is Programming?",
        lessons: [
          {
            title: "What Does It Mean to \"Program\" a Computer?",
            body:
              "Programming is writing a precise, step-by-step set of instructions that a computer can follow exactly, to make it do something useful. Those instructions are called code, written in a programming language — a set of words and symbols the computer understands, like Python or JavaScript.\n\n" +
              "The key difference from talking to a person: a computer follows instructions exactly, with zero assumption of what you \"meant.\" A recipe that says \"add a bit of salt\" works fine for a person, but a computer needs an exact instruction — \"add 2 grams of salt\" — because it can't guess or use judgement the way a person can.\n\n" +
              "That's why programming often feels like a very literal, very patient conversation: you break a task down into small, unambiguous steps, in an order the computer can follow one at a time.\n\n" +
              "For example: imagine trying to explain \"how to make a cup of tea\" so precisely that even someone who has never seen tea before couldn't get it wrong — boil exactly how much water, wait for it to reach exactly what temperature, add the tea bag, wait exactly how many minutes, remove the bag, add exactly how much milk. That level of precise, no-assumptions detail is exactly what writing a computer program feels like — nothing is left for the computer to figure out on its own.\n\n" +
              "Imagine this scenario: a simple app that calculates a student's average test score has a program behind it that says, in effect: \"take every score the student entered, add them all together, then divide by how many scores there were.\" If a programmer forgot to tell the computer to divide by the count — leaving it to just show the total instead — the app would show the wrong number every single time, because the computer only ever does exactly what it was told, nothing more and nothing less.",
          },
          {
            title: "Reading Your First Line of Code",
            body:
              "Here's a real, complete piece of code, written in a language called Python:\n\n" +
              "print(\"Hello, World!\")\n\n" +
              "This is traditionally the very first program anyone writes when learning to code — it's simple enough to explain in one sentence, but it proves the whole chain (writing code, running it, seeing a result) actually works.\n\n" +
              "Breaking it down: print is an instruction meaning \"show this on the screen.\" The text inside the quotation marks, \"Hello, World!\", is exactly what gets shown — anything inside quotes is treated as plain text, not as another instruction. The round brackets tell the computer \"here's the information print needs to do its job.\"\n\n" +
              "Run this line, and the computer displays: Hello, World! — one instruction, followed exactly, producing one visible result. Every program you'll ever see, no matter how complex, is built from many small steps like this one, combined together.\n\n" +
              "For example: if you changed the text inside the quotes to print(\"Good morning!\"), the computer would display exactly that instead — \"Good morning!\" — because it isn't \"understanding\" a greeting, it's just faithfully displaying whatever exact text you put between the quotation marks. Change the text, change the output; the instruction itself (print) never changes what it does.\n\n" +
              "Imagine this scenario: you write print(\"Hello, World!\") but accidentally leave out one of the closing quotation marks. Rather than guessing what you meant and running it anyway, the computer will refuse to run the program at all and show an error — because code has to be exact. This is normal and happens to every programmer constantly; reading the error message and fixing the small mistake is a completely ordinary part of writing code, not a sign that something has gone badly wrong.",
          },
        ],
      },
    ],
  },
];
