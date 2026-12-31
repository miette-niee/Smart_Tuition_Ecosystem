import type { QuizQuestion } from "../../src/services/quiz";

export interface AssessmentSeed {
  lessonTitle: string;
  title: string;
  instructions?: string;
  randomizeOrder?: boolean;
  questions: QuizQuestion[];
}

export const IT_PROGRAMME_QUIZZES: AssessmentSeed[] = [
  {
    lessonTitle: "What Is a Peripheral?",
    title: "What Is a Peripheral? Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "peripheral-definition",
        type: "SINGLE",
        prompt: "What is a peripheral?",
        options: [
          "Any piece of hardware that connects to a computer from the outside",
          "Software that runs inside a computer",
          "A type of internet connection",
          "The main processor of a computer",
        ],
        correctIndex: 0,
      },
      {
        id: "input-vs-output",
        type: "SINGLE",
        prompt: "What's the difference between an input device and an output device?",
        options: [
          "There is no difference",
          "Input sends information into the computer; output sends information out of it",
          "Input devices are always more expensive",
          "Output devices only work with laptops",
        ],
        correctIndex: 1,
      },
      {
        id: "cafe-tower-scenario",
        type: "SINGLE",
        prompt: "At an internet café, if you unplug the monitor, keyboard and mouse from a desktop tower, what's true?",
        options: [
          "The tower is no longer a computer",
          "The tower is still a computer, just one nobody can see or control any more",
          "The tower stops thinking entirely",
          "This is impossible to do",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "What Is a Computer, Really?",
    title: "What Is a Computer? Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "hardware-vs-software",
        type: "SINGLE",
        prompt: "Which of these is an example of software, not hardware?",
        options: ["A monitor", "A calculator app", "A keyboard", "A CPU chip"],
        correctIndex: 1,
      },
      {
        id: "computer-definition",
        type: "SINGLE",
        prompt: "What does a computer fundamentally do?",
        options: [
          "Only makes phone calls",
          "Takes in information, follows instructions, and produces a result",
          "Only stores photos",
          "Only connects to Wi-Fi",
        ],
        correctIndex: 1,
      },
      {
        id: "new-laptop-scenario",
        type: "SINGLE",
        prompt:
          "A brand-new laptop has no apps or operating system installed yet, but every physical part works. What's true about it?",
        options: [
          "It can already browse the web perfectly",
          "It's broken and needs a repair",
          "It can't do anything useful yet, because it has no software",
          "It will fix itself automatically",
        ],
        correctIndex: 2,
      },
    ],
  },
  {
    lessonTitle: "Output Devices — Monitor, Printer and Speakers",
    title: "Output Devices Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "output-devices-list",
        type: "MULTISELECT",
        prompt: "Select every device below that is an output device.",
        options: ["Speakers", "Keyboard", "Printer", "Mouse", "Monitor"],
        correctIndices: [0, 2, 4],
      },
      {
        id: "headphones-vs-speakers",
        type: "SINGLE",
        prompt: "You plug in headphones instead of using your laptop's speakers late at night. What changes?",
        options: [
          "The video itself changes",
          "Nothing changes about the video — you've only swapped which output device handles the audio",
          "The monitor turns off",
          "The laptop stops working",
        ],
        correctIndex: 1,
      },
      {
        id: "print-preview-scenario",
        type: "SINGLE",
        prompt: "When printing an essay, you first see a preview on the monitor before the printer produces the page. What does this show?",
        options: [
          "The monitor and printer are the same device",
          "Two different output devices can handle the same document in different ways",
          "Printers can only work after the monitor breaks",
          "Previewing is unrelated to output devices",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "Types of Computers You Use Every Day",
    title: "Types of Computers Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "computer-types",
        type: "MULTISELECT",
        prompt: "Select every device below that is a type of computer.",
        options: ["Desktop", "Smartphone", "A plain paper notebook", "Tablet", "A pencil"],
        correctIndices: [0, 1, 3],
      },
      {
        id: "laptop-vs-desktop",
        type: "SINGLE",
        prompt: "What is the main trade-off a laptop makes compared to a desktop?",
        options: [
          "It trades some power for portability",
          "It can never connect to the internet",
          "It has no screen",
          "It only runs one app at a time",
        ],
        correctIndex: 0,
      },
      {
        id: "same-account-scenario",
        type: "SINGLE",
        prompt: "Why can the same email account be checked on a desktop, laptop, and smartphone?",
        options: [
          "It can't — each device needs its own separate account",
          "Because checking email is software (an app or website), not tied to one physical machine",
          "Because all three devices are secretly the same computer",
          "Only smartphones can check email",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "Input Devices — Mouse, Keyboard and More",
    title: "Input Devices Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "input-devices-list",
        type: "MULTISELECT",
        prompt: "Select every device below that is an input device.",
        options: ["Webcam", "Printer", "Microphone", "Speakers", "Touchpad"],
        correctIndices: [0, 2, 4],
      },
      {
        id: "video-call-inputs",
        type: "MULTISELECT",
        prompt: "During a video call, which of these input devices are typically working at the same time?",
        options: ["Webcam", "Microphone", "Keyboard or mouse (for muting, chat)", "Printer"],
        correctIndices: [0, 1, 2],
      },
      {
        id: "mouse-stops-scenario",
        type: "SINGLE",
        prompt: "Your mouse stops working, but your keyboard still works fine. What can you still do?",
        options: [
          "Nothing at all — the whole computer is unusable",
          "Keep typing text, but not click buttons or open menus",
          "Only use the printer",
          "Automatically fix the mouse",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "The CPU — Your Computer's Brain",
    title: "The CPU Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "cpu-job",
        type: "SINGLE",
        prompt: "What does the CPU do?",
        options: [
          "Stores files permanently",
          "Displays images on the screen",
          "Carries out the instructions software gives it",
          "Connects the computer to Wi-Fi",
        ],
        correctIndex: 2,
      },
      {
        id: "cpu-kitchen-analogy",
        type: "SINGLE",
        prompt: "In the \"kitchen\" comparison, what does the CPU represent?",
        options: ["The recipe", "The ingredients", "The chef", "The pantry"],
        correctIndex: 2,
      },
      {
        id: "slower-cpu-scenario",
        type: "SINGLE",
        prompt: "Two otherwise-identical laptops have different CPUs — one much older and weaker. Opening 20 browser tabs on both, what would you expect?",
        options: [
          "No difference at all",
          "The older CPU's laptop feels sluggish and slower to respond",
          "The newer CPU's laptop won't turn on",
          "Both laptops will run exactly the same speed",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "RAM vs Storage — What's the Difference?",
    title: "RAM vs Storage Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "ram-vs-storage-persistence",
        type: "SINGLE",
        prompt: "What happens to the data in RAM when the computer loses power?",
        options: [
          "It's saved automatically",
          "It's wiped — nothing in RAM survives a restart",
          "It gets printed out",
          "It moves itself to storage",
        ],
        correctIndex: 1,
      },
      {
        id: "storage-job",
        type: "SINGLE",
        prompt: "What is storage (a hard drive or SSD) used for?",
        options: [
          "Only holding the currently active app, briefly",
          "Long-term memory — files, photos and apps that need to stick around",
          "Only cooling the CPU down",
          "Broadcasting Wi-Fi",
        ],
        correctIndex: 1,
      },
      {
        id: "power-outage-scenario",
        type: "SINGLE",
        prompt: "You type a report for two hours without saving, and the power suddenly cuts out. What happens to your work?",
        options: [
          "It's safe, because typing is automatically saved to storage",
          "It's gone — it only ever existed in RAM, which empties when power cuts",
          "It gets emailed to you automatically",
          "Nothing changes, the computer keeps running on battery forever",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "What Is the Internet?",
    title: "What Is the Internet? Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "internet-definition",
        type: "SINGLE",
        prompt: "What is the internet?",
        options: [
          "A single company that owns all websites",
          "A giant network of connected computers around the world",
          "Another name for a web browser",
          "A type of computer chip",
        ],
        correctIndex: 1,
      },
      {
        id: "web-vs-internet",
        type: "SINGLE",
        prompt: "How does the World Wide Web relate to the internet?",
        options: [
          "They are exactly the same thing",
          "The Web is one thing that runs on top of the internet — email and video calls use the internet too",
          "The Web is a separate network with no connection to the internet",
          "The internet only exists inside web browsers",
        ],
        correctIndex: 1,
      },
      {
        id: "photo-abroad-scenario",
        type: "SINGLE",
        prompt: "When you send a photo to a friend in another country through a messaging app, what actually happens?",
        options: [
          "The photo teleports instantly with no physical connection involved",
          "It travels as data across real physical networks and cables between countries",
          "It's printed and mailed automatically",
          "It only works if both phones are the same brand",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "What Is Wi-Fi?",
    title: "What Is Wi-Fi? Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "wifi-what-it-is",
        type: "SINGLE",
        prompt: "What is Wi-Fi?",
        options: [
          "A cable that connects two computers directly",
          "A way to connect to the internet wirelessly using radio signals",
          "Another name for a web browser",
          "A type of printer",
        ],
        correctIndex: 1,
      },
      {
        id: "wifi-connect-requirements",
        type: "MULTISELECT",
        prompt: "What do you normally need to connect a device to a Wi-Fi network?",
        options: ["The network's name (SSID)", "The network's password", "A physical cable", "A printed map of the building"],
        correctIndices: [0, 1],
      },
      {
        id: "wifi-signal-weakens",
        type: "SINGLE",
        prompt: "Why might a video call get choppier as you walk further from your router into another room?",
        options: [
          "The internet itself changes speed",
          "The Wi-Fi radio signal has to pass through more walls and gets weaker with distance",
          "Your phone automatically slows down after a while",
          "It's unrelated to Wi-Fi at all",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "What Is a Router?",
    title: "What Is a Router? Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "router-job",
        type: "SINGLE",
        prompt: "What is a router's main job at home?",
        options: [
          "It stores your files so you never lose them",
          "It shares one internet connection between all your devices and broadcasts Wi-Fi",
          "It charges your phone wirelessly",
          "It blocks all incoming phone calls",
        ],
        correctIndex: 1,
      },
      {
        id: "router-vs-modem",
        type: "SINGLE",
        prompt: "What's the difference between a router and a modem?",
        options: [
          "There is no difference, they're the same thing",
          "The modem gets you onto the internet; the router shares that connection around your home",
          "A router is only for phones, a modem is only for laptops",
          "A modem is a type of printer",
        ],
        correctIndex: 1,
      },
      {
        id: "wifi-down-scenario",
        type: "SINGLE",
        prompt: "Wi-Fi suddenly stops working across the whole house. What's a common first fix technicians suggest?",
        options: [
          "Buy an entirely new house",
          "Unplug the router, wait ten seconds, and plug it back in",
          "Nothing can be done, it's permanent",
          "Delete all your files",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "Strong Passwords and Account Safety",
    title: "Password Safety Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "strong-password-traits",
        type: "MULTISELECT",
        prompt: "Which of these make a password stronger?",
        options: [
          "It's at least 12 characters long",
          "It's your own name or birthday",
          "It isn't reused on other important accounts",
          "It's the word \"password\"",
        ],
        correctIndices: [0, 2],
      },
      {
        id: "two-factor-purpose",
        type: "SINGLE",
        prompt: "What does two-factor authentication add on top of a password?",
        options: [
          "Nothing extra, it's the same as a password",
          "A second check, usually a code sent to your phone, that a password alone can't get past",
          "It makes the password itself longer",
          "It deletes your account after one login attempt",
        ],
        correctIndex: 1,
      },
      {
        id: "reused-password-scenario",
        type: "SINGLE",
        prompt: "An old website you signed up for years ago gets hacked, leaking your password. Why is this worse if you reused that same password elsewhere?",
        options: [
          "It isn't worse — leaks never matter",
          "The attackers can now try that same password on your other accounts, like email or banking",
          "It only affects the hacked website, nothing else",
          "Reusing passwords makes them automatically stronger",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "Spotting a Scam or Phishing Message",
    title: "Spotting Phishing Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "phishing-warning-signs",
        type: "MULTISELECT",
        prompt: "Which of these are common warning signs of a phishing message?",
        options: [
          "It creates urgency (\"act within 24 hours!\")",
          "It asks you to click a link and log in",
          "It's from someone you've emailed for years with no unusual requests",
          "It asks for your full password or PIN by message",
        ],
        correctIndices: [0, 1, 3],
      },
      {
        id: "safe-habit",
        type: "SINGLE",
        prompt: "What's the safest thing to do with a suspicious message claiming to be your bank?",
        options: [
          "Click its link immediately to check",
          "Reply asking if it's real",
          "Don't click it — go to your bank's site directly yourself, the way you normally would",
          "Forward it to everyone you know",
        ],
        correctIndex: 2,
      },
      {
        id: "delivery-text-scenario",
        type: "SINGLE",
        prompt: "You get a text: \"Your parcel could not be delivered, click here and pay a small redelivery fee.\" What should make you suspicious?",
        options: [
          "Nothing, this is completely normal",
          "It creates urgency and asks for a card payment through a text link, which real delivery companies rarely do",
          "Delivery companies never send texts at all",
          "The text is too polite",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "What Is an Operating System?",
    title: "Operating Systems Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "os-job",
        type: "SINGLE",
        prompt: "What is an operating system's main job?",
        options: [
          "It's just one app among many, with no special role",
          "It manages the whole computer and lets every other app run",
          "It only exists to play music",
          "It's a type of printer",
        ],
        correctIndex: 1,
      },
      {
        id: "os-examples",
        type: "MULTISELECT",
        prompt: "Select every item below that is an operating system.",
        options: ["Windows", "macOS", "A web browser", "Android"],
        correctIndices: [0, 1, 3],
      },
      {
        id: "multitasking-scenario",
        type: "SINGLE",
        prompt: "Music plays in the background while you browse the web and a notification pops up — all at once, without anything crashing. What's responsible for that?",
        options: [
          "Pure luck",
          "The operating system juggling multiple programs at the same time",
          "The music app secretly controls the browser",
          "It only works because the phone is brand new",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "Understanding Files and Folders",
    title: "Files and Folders Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "file-vs-folder",
        type: "SINGLE",
        prompt: "What's the difference between a file and a folder?",
        options: [
          "There is no difference",
          "A file is a single saved item; a folder is a container that holds files (or other folders)",
          "A folder is always bigger than any file",
          "A file can only exist inside an email",
        ],
        correctIndex: 1,
      },
      {
        id: "path-definition",
        type: "SINGLE",
        prompt: "What is a file's \"path\"?",
        options: [
          "Its file size",
          "A description of exactly which folder (inside which folder) it lives in",
          "How long ago it was created",
          "Its file extension",
        ],
        correctIndex: 1,
      },
      {
        id: "lost-essay-scenario",
        type: "SINGLE",
        prompt: "You saved an essay into \"Documents > School > English\" but later can't find it. What's the best approach?",
        options: [
          "Assume the computer deleted it — files vanish randomly",
          "Go directly to that same folder path, since files stay exactly where they were saved",
          "Buy a new computer",
          "It's impossible to ever find it again",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "Common File Types You'll See",
    title: "File Types Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "extension-purpose",
        type: "SINGLE",
        prompt: "What does a file's extension (like .pdf or .mp4) tell you?",
        options: [
          "Nothing useful",
          "What kind of content is inside and which app should likely open it",
          "How old the file is",
          "Who created the file",
        ],
        correctIndex: 1,
      },
      {
        id: "match-extensions",
        type: "MULTISELECT",
        prompt: "Select every extension below that is used for an image.",
        options: [".jpg", ".mp3", ".png", ".mp4"],
        correctIndices: [0, 2],
      },
      {
        id: "rename-extension-scenario",
        type: "SINGLE",
        prompt: "If you rename \"report.docx\" to \"report.pdf\", does it actually become a real PDF?",
        options: [
          "Yes, renaming instantly converts any file",
          "No — the extension is just a label; the actual content stays a Word document underneath",
          "It becomes a video file instead",
          "It deletes the file",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "What Does It Mean to \"Program\" a Computer?",
    title: "What Is Programming? Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "programming-definition",
        type: "SINGLE",
        prompt: "What is programming?",
        options: [
          "Randomly clicking buttons until something works",
          "Writing precise, step-by-step instructions a computer can follow exactly",
          "Only fixing broken computers",
          "Designing a computer's physical case",
        ],
        correctIndex: 1,
      },
      {
        id: "computer-vs-person",
        type: "SINGLE",
        prompt: "What's the key difference between giving instructions to a computer versus a person?",
        options: [
          "There's no difference at all",
          "A computer follows instructions exactly, with no assumption of what you \"meant\"",
          "Computers are better at guessing intentions than people",
          "Computers ignore instructions they disagree with",
        ],
        correctIndex: 1,
      },
      {
        id: "average-score-scenario",
        type: "SINGLE",
        prompt:
          "An app is supposed to calculate a student's average score (total divided by count), but the programmer forgot to include the \"divide by count\" step. What happens?",
        options: [
          "The computer figures out the mistake and fixes it automatically",
          "The app shows the wrong number every time, because the computer only does exactly what it was told",
          "The app refuses to run at all",
          "It doesn't matter, averages don't need division",
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    lessonTitle: "Reading Your First Line of Code",
    title: "Reading Code Quiz",
    instructions: "Check what you've learned before moving on.",
    questions: [
      {
        id: "print-purpose",
        type: "SINGLE",
        prompt: "In print(\"Hello, World!\"), what does the print instruction do?",
        options: [
          "Sends the text to a physical printer",
          "Shows the given text on the screen",
          "Deletes the text",
          "Plays a sound",
        ],
        correctIndex: 1,
      },
      {
        id: "quotes-meaning",
        type: "SINGLE",
        prompt: "Why is \"Hello, World!\" written inside quotation marks in the code?",
        options: [
          "It's optional decoration with no real purpose",
          "Anything inside quotes is treated as plain text, not another instruction",
          "Quotes make the code run faster",
          "Quotes are required only for numbers",
        ],
        correctIndex: 1,
      },
      {
        id: "missing-quote-scenario",
        type: "SINGLE",
        prompt: "You write print(\"Hello, World!) but forget the closing quotation mark. What happens when you try to run it?",
        options: [
          "The computer guesses what you meant and runs it anyway",
          "The computer refuses to run the program and shows an error, since code has to be exact",
          "It runs perfectly with no issues",
          "It automatically adds the missing quote for you",
        ],
        correctIndex: 1,
      },
    ],
  },
];
