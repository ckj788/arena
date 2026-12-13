export const GUIDE_TOPICS = [
  { id: "plan", title: "Plan the launch", summary: "Set a goal and decide what you need for day one." },
  { id: "explain", title: "Write and illustrate", summary: "Help a visitor understand the work in a single glance." },
  { id: "publish", title: "Get discovered", summary: "Prepare for search and reach the right communities." },
  { id: "learn", title: "Learn from users", summary: "Turn early conversations and visits into a decision." },
] as const;

export type GuideLink = { label: string; href: string };
export type GuideSection = {
  id: string;
  title: string;
  paragraphs: string[];
  template?: boolean;
  checklist?: string[];
  example?: { title: string; text: string };
  links?: GuideLink[];
};
export type ResourceGuide = {
  topic: (typeof GUIDE_TOPICS)[number]["id"];
  slug: string;
  title: string;
  description: string;
  category: string;
  publishedAt: string;
  updatedAt: string;
  sections: GuideSection[];
  sources: GuideLink[];
};

// These are editorial guides, not generated product reviews. Dates change only
// with a substantive edit, and source links do not imply a hands-on tool test.
export const RESOURCE_GUIDES: ResourceGuide[] = [
  {
    slug: "how-to-launch-a-product",
    topic: "plan",
    title: "How to Launch a Product: An Indie Maker’s Checklist",
    description: "Plan a product launch from first user to follow-up: define the audience, prepare a demo, choose startup listing sites and learn from real product feedback.",
    category: "Launch preparation",
    publishedAt: "2026-10-11",
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "define-the-launch",
        title: "1. Decide what this product launch should teach you",
        paragraphs: [
          "A product launch is an invitation for a particular audience to try something useful. It is not just an announcement, a leaderboard position or a batch of directory submissions. Before choosing a date, write down who should respond, which task they should complete and what you want to learn from their response.",
          "For a new SaaS product, that might be whether a freelancer can finish an invoice without help. For a developer tool, it might be whether a developer can connect a sample project. Choose an outcome you can observe. A visitor who completes the task and returns provides different evidence from a person who likes the announcement.",
          "You can launch a startup in small stages. An invitation-only beta tests a workflow; a public release tests your explanation and onboarding with a wider audience. This guide covers releasing a usable software product, not incorporation, fundraising or a complete guide to starting a company.",
        ],
        example: { title: "Write a launch hypothesis", text: "For freelance designers who send weekly client updates, our product should make it possible to record and share one clear update in a single session. We want to learn where first-time users get stuck and whether they use it again on their next project." },
      },
      {
        id: "ready-to-release",
        title: "2. Make one workflow ready for a first-time user",
        paragraphs: [
          "A launch does not require every planned feature. It does require a truthful description of what works today. Test the path from your public page to the promised result in a fresh browser session. If there is a waitlist, say so; if access is limited, explain the limit before someone registers.",
          "Check your mobile layout, sign-in, loading and error states, and any purchase or cancellation flow that is part of the release. Use a test account and sample data. Do not ask early users to share sensitive documents merely to demonstrate that the product works.",
        ],
        checklist: [
          "A visitor can understand the intended user and the problem being solved.",
          "The main call to action matches the actual availability: try, join beta or join waitlist.",
          "Your advertised workflow works without private setup instructions from the maker.",
          "Pricing, usage limits and the support contact are visible and accurate.",
          "You have a way to collect problems and explain what happens to submitted data.",
        ],
      },
      {
        id: "launch-assets",
        title: "3. Prepare your product page, screenshots and demo",
        paragraphs: [
          "Explain the product in the language of the task, not only its technology. Lead with what someone can do, then show the input and result. A good product page answers who it is for, what is usable now, how to get access and what it costs. Keep the description consistent with the product itself.",
          "Record one short demonstration of the main workflow using product demo software or a simple screen recorder. Show the result early, then the steps needed to produce it. Use genuine screenshots, readable text and a clean test account. A polished animation should not imply that an unfinished feature is available.",
          "Keep a small launch kit: product name, one-sentence explanation, working URL, logo, screenshots, demo link, current pricing and a maker contact. Adapt the introduction to each community instead of pasting the same promotional message everywhere.",
        ],
        example: { title: "A clearer introduction", text: "Instead of ‘the next-generation AI-powered productivity platform’, try ‘Turn a recorded customer call into a draft follow-up email that you review before sending.’ Use this structure only if it describes a real workflow in your product." },
        links: [{ label: "Choose tools for recording a demo and preparing launch assets", href: "/resources/tools-for-solopreneurs" }],
      },
      {
        id: "choose-channels",
        title: "4. Choose where to launch a product",
        paragraphs: [
          "Different channels answer different needs. Startup directories and startup listing sites provide a discoverable profile. Product launch platforms can create a publishing moment. A community conversation can explain a working project and surface objections. None of those automatically gives you qualified customers.",
          "Start with a small number of relevant channels that you can support. Read the official submission rules, check eligibility and review waiting times. A pre-release beta and a finished SaaS product may qualify for different platforms. Choose Product Hunt or an alternative because of audience fit and format, not because a high domain rating guarantees useful traffic.",
          "Indie Clash combines public product discovery with optional Arena participation. You can publish a product profile without claiming that the product has already won a battle or received user testing. Browse recent product launches to see how other makers explain their work, then prepare your own accurate profile.",
        ],
        links: [
          { label: "Compare free and paid startup directories", href: "/resources/startup-launch-directories" },
          { label: "Explore new indie products and recent launches", href: "/products" },
        ],
      },
      {
        id: "launch-day",
        title: "5. Be present on launch day",
        paragraphs: [
          "Before posting, open every public link and check that the description still matches the released version. Be available to answer questions in the channel where you launched. If a user reports a problem, ask for the task and the step that failed rather than dismissing it as user error.",
          "Make a specific feedback request. Ask whether the first step is understandable or where someone expected a different result. Do not ask for positive reviews or coordinated votes as a substitute for learning. Follow the rules of each platform and disclose when you are the maker.",
          "For a serious incident, fix the problem or pause affected access before sending more people into the broken workflow. Share an honest update. A smaller launch with working onboarding is more useful than a large burst of visitors who cannot use the product.",
        ],
        links: [{ label: "Adapt your launch announcement for each channel", href: "/resources/product-launch-announcement" }],
      },
      {
        id: "after-launch",
        title: "6. Turn feedback into the next release",
        paragraphs: [
          "Separate attention from activation. Profile views, website visits, signups, completed tasks, repeat use and purchases are different events. If you cannot measure a step yet, mark it as unknown rather than filling the gap with assumptions. Directory impressions and upvotes are not the same as paying customers.",
          "Keep a simple record of the source, user task, obstacle, evidence and next action. Repeated confusion in the same step is a stronger reason to change onboarding than an isolated request for a feature outside your target audience. Tell participants what you changed when they have agreed to follow-up.",
          "After launch day, update your public profile when availability or pricing changes, improve the demo where questions recur and try the next relevant channel. Do not create a new listing for the same product merely to simulate a new launch. Release useful changes and explain them clearly.",
        ],
        links: [{ label: "Recruit beta testers and ask better feedback questions", href: "/resources/find-beta-testers" }],
      },
    ],
    sources: [{ label: "Product Hunt’s official launch guide", href: "https://www.producthunt.com/launch" }],
  },
  {
    slug: "find-beta-testers",
    topic: "learn",
    title: "How to Find Beta Testers and Get Useful Product Feedback",
    description: "Recruit relevant beta testers, plan a focused beta test and turn startup feedback into decisions. Includes an invitation template and a practical feedback log.",
    category: "Validation & feedback",
    publishedAt: "2026-10-11",
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "choose-the-question",
        title: "1. Match the feedback method to the question",
        paragraphs: [
          "Product feedback is useful when it comes from someone who faces the problem you are trying to solve. Before looking for beta testers, decide whether you need to test the idea, the explanation or the working product. Those are different questions, and one positive comment cannot answer all of them.",
          "To test your idea, talk about how people handle the problem today and what makes the current approach difficult. To test the explanation, ask someone to describe what they think the product does after seeing the page. Beta testing goes further: participants use a pre-release product under agreed conditions and report what happens.",
          "A startup review, a vote or a comparison between product pitches can surface first impressions. It does not establish that the reviewer completed your workflow, that the software is reliable or that anyone will pay. Keep each type of evidence labeled when making decisions.",
        ],
      },
      {
        id: "recruit-testers",
        title: "2. Find beta testers who actually fit the product",
        paragraphs: [
          "Describe the tester in terms of a task and a constraint. ‘Anyone interested in AI’ is less useful than ‘freelance editors who turn recorded interviews into client drafts’. Ask candidates how they solve the problem now and when they last needed to do it. A recent, concrete example is more informative than general enthusiasm.",
          "Start with existing users, people who asked about the workflow and relevant communities where you already participate. Check whether recruitment posts are allowed. Contact people individually when you have a legitimate reason to think the task fits; do not scrape lists or send repeated unwanted invitations.",
          "Use startup directories to make the product discoverable, but explain that access is a beta when applicable. For builder communities, share a working example and ask a focused question. Friends and fellow makers can help you spot confusing copy, but they are not automatically representative customers.",
        ],
        checklist: [
          "The participant has a relevant task, not just an interest in helping you.",
          "They know what works today and which features are still unfinished.",
          "The expected time, access requirements and any compensation are stated upfront.",
          "They understand what information you will record and can decline or stop.",
        ],
        links: [{ label: "Choose a suitable startup directory or launch community", href: "/resources/startup-launch-directories" }],
      },
      {
        id: "invite-template",
        template: true,
        title: "3. Send a clear beta tester invitation",
        paragraphs: [
          "A useful invitation names the task, explains the commitment and gives the recipient a real choice. Ask for honest observations, not a favorable review. If you offer compensation, make it independent of whether the feedback is positive. Do not imply that a place on a mailing list creates consent to join a research session.",
          "For early sessions, use sample data and temporary accounts where possible. Explain whether a call or screen recording is optional, and ask permission before recording. Do not ask for passwords, private customer information or unnecessary personal details in the recruitment form.",
        ],
        example: { title: "Adapt this invitation to your real test", text: "Hi [name], you mentioned [specific task]. I’m building [product] to help with [outcome]. Would you try [one task] with sample data and tell me where it becomes confusing? It should take about [honest estimate]. This is a beta, so [known limitation]. There’s no obligation to buy or leave a review. [Explain recording, data handling and any compensation.]" },
      },
      {
        id: "run-the-test",
        title: "4. Give each tester one realistic task",
        paragraphs: [
          "Write a task in terms of the result, not instructions for clicking each button. ‘Send a project update to a client’ reveals more about onboarding than ‘click the purple button, choose this template and press send’. Let the participant attempt the task before explaining the interface.",
          "If you are observing a session, note the first point of hesitation, incorrect assumptions, errors and whether the person reaches the intended result. Intervene when needed for safety, but distinguish an assisted completion from an unassisted one. For an asynchronous beta test, give participants a short reporting format and a contact for blocking problems.",
          "Ask what they expected at the point where reality differed. Avoid leading questions such as ‘Wasn’t that easy?’ Ask whether they would use the product for their next real task and why. Treat stated future intent as a hypothesis until you can observe actual use.",
        ],
        checklist: [
          "What task did you try, and what were you using before?",
          "Where did you first become unsure what to do?",
          "What result did you expect, and what actually happened?",
          "Could you finish without assistance? If not, what blocked you?",
          "What would make this useful enough for your next real task?",
        ],
      },
      {
        id: "feedback-log",
        title: "5. Turn startup feedback into a decision log",
        paragraphs: [
          "Record the user type, task, observation and impact before writing a proposed solution. ‘The tester could not find the export’ is evidence; ‘we need a full redesign’ is an interpretation. Group repeated observations about the same workflow and separate bugs from unclear explanations or requests outside the intended use case.",
          "Prioritize blockers to the core task, then recurring friction. A request for another integration may matter later, but not if new users cannot finish the workflow you already advertise. Keep unanswered questions visible and arrange another relevant test rather than treating silence as satisfaction.",
          "Choose a follow-up action for each meaningful issue: fix, investigate, clarify, defer or decline with a reason. Re-test the changed step. A small log with evidence and decisions is more useful than a long feature wishlist with no indication of who requested it or why.",
        ],
        example: { title: "Example feedback record", text: "User: freelance editor. Task: export a reviewed draft. Observation: looked in the document menu and missed the toolbar action. Outcome: completed only after a hint. Next action: improve the label and placement, then test the same task again without instructions. This is an illustrative example, not an Indie Clash user study." },
        links: [{ label: "Turn tester notes into a first-week review", href: "/resources/product-launch-retrospective" }],
      },
      {
        id: "arena-feedback",
        title: "6. Use Indie Clash feedback for the right job",
        paragraphs: [
          "Indie Clash provides product discovery and optional Arena comparisons with community critique. This can help you understand how a product is presented and which differences attract attention. It is not a managed beta tester recruitment service, a QA certification or a guarantee of customers.",
          "Use community comments to choose what to investigate with real users. If someone questions your value proposition, improve the explanation and ask a relevant participant to attempt the task. If two products are compared in an Arena battle, the result reflects that comparison; it does not prove that the winner is better for every user.",
          "Publish an accurate profile, make the usable workflow easy to find and keep availability current. For a public launch, combine your feedback log with a practical release plan rather than waiting for votes alone to validate the startup.",
        ],
        links: [
          { label: "See how Arena comparisons work", href: "/arena" },
          { label: "Prepare your product launch", href: "/resources/how-to-launch-a-product" },
        ],
      },
    ],
    sources: [{ label: "Indie Clash Arena — the community feature described here", href: "/arena" }],
  },
  {
    slug: "tools-for-solopreneurs",
    topic: "plan",
    title: "How to Choose Launch Tools as a Solo Founder",
    description: "Run a short trial before committing to a launch tool. Check your landing page, record a demo, prepare images and follow up with interested visitors.",
    category: "Tools & workflows",
    publishedAt: "2026-10-11",
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "choose-by-task",
        title: "1. Give each tool a job and a time budget",
        paragraphs: [
          "Start with the last launch task that took much longer than you expected. Write down the moment you got stuck and how often you do the work. A slow export you run twice a year can wait. A five-minute cleanup step you repeat for every reply may deserve attention today.",
          "Set a time limit for the trial and prepare one piece of sample work. Use the same file, browser size and desired output for each attempt. Include the time spent creating an account, learning the interface and moving the result to its final destination. This is the cost you actually experience when working alone.",
        ],
        template: true,
        example: { title: "A trial card you can reuse", text: "Task — [what needs to get done]\nCurrent method — [steps and minutes]\nTrial budget — [time and money]\nRequired output — [file, link or record]\nKeep it if — [observable improvement]\nExit plan — [how to take the work with you]" },
      },
      {
        id: "open-source-seo-tools",
        title: "2. Start with a technical check you can repeat",
        paragraphs: [
          "Choose one public page and one question. For example, can a signed-out reader reach your launch page from the homepage and follow its main link? Do this manually once. Save the final address and the result so you have a baseline before trying an automated audit.",
          "For a single page, a browser check may cover the task. If you maintain a large collection of pages with a shared template, try a small sample from different sections. Look for a report that identifies the affected addresses and the exact element to revisit. Fix one issue on a test copy, repeat the check and see whether you can recognize the improvement.",
          "Include setup and maintenance in your notes when trying an open-source audit tool. Decide who will update it and where reports will be saved. A short set of checks you can run before every release is useful even if you never automate the entire review.",
        ],
        links: [
          { label: "Run the launch page SEO checklist", href: "/resources/launch-page-seo-checklist" },
        ],
      },
      {
        id: "product-demo-software",
        title: "3. Test the cost of changing a demo",
        paragraphs: [
          "Record a short walkthrough of one task, starting with a clean workspace and ending at the first usable result. Export the clip and watch it on a phone with sound off. Write down how long it takes to find the action and whether you can tell what changed.",
          "Now imagine that a button in the middle of the workflow moves. Replace that step and time the edit. This second attempt often tells you more about the recording workflow than the first one. If every small change requires a complete retake, a series of independent still images may be easier to maintain.",
          "An interactive tour is worth testing when a visitor needs to choose between several paths. Try the wrong path deliberately and see how easily you can return. Check that the tour still makes sense for a visitor using a small screen.",
        ],
        links: [{ label: "Test the walkthrough with a first-time user", href: "/resources/find-beta-testers" }],
      },
      {
        id: "launch-images",
        title: "4. Check whether you can reuse the source file",
        paragraphs: [
          "Take one screenshot with fictitious data. Prepare a wide version for a page and a narrow version for a post. Save the original, the editable copy and both exports in the same folder. Reopen the editable copy the next morning and change one label. Can you do it without rebuilding the image?",
          "Look at the final files on their intended backgrounds. Check the smallest labels, the edges of a crop and the clarity of any annotation. If you keep doing the same edits, record the dimensions and naming convention beside your originals. That little record can save a future round of experimentation.",
        ],
        links: [
          { label: "Plan the screenshots for a launch", href: "/resources/product-launch-screenshots" },
        ],
      },
      {
        id: "lead-generation-tools",
        title: "5. Follow a test inquiry all the way through",
        paragraphs: [
          "Enter an inquiry using a test address you control. Check the confirmation the visitor receives and the notification that reaches you. Then try to find the inquiry a day later. Can you tell what the person wanted, which page they came from if known, and whether you owe them a reply?",
          "Try submitting twice and correcting a typo. Decide how you will handle duplicates and which information you actually need to collect. Keep a request for beta access separate from a request for a newsletter. Test your export with sample records so you know whether the important fields will survive a change of service.",
        ],
        links: [
          { label: "Write a clear invitation for beta testers", href: "/resources/find-beta-testers" },
        ],
      },
      {
        id: "minimal-launch-stack",
        title: "6. Make the keep or drop decision",
        paragraphs: [
          "Put the original method beside the trial and include the setup cost. Suppose setup takes 45 minutes and the new process saves five minutes each time. You break even on time after nine uses, assuming no further maintenance. A task you repeat next week deserves a different decision from one you repeat next year.",
          "Keep the smallest workable process written down. Record where to find the files and how to repeat the last export. Cancel unused trials before their renewal dates if you decide to move on. At the next launch, start with this record and change only the parts that slowed you down.",
        ],
        links: [
          { label: "Build a day-one launch plan", href: "/resources/how-to-launch-a-product" },
        ],
      },
    ],
    sources: [],
  },
  {
    slug: "how-to-write-a-product-tagline",
    topic: "explain",
    title: "How to Write a Product Tagline That Explains the Job",
    description: "Write a one-line description for a launch directory. Try three tagline formulas, edit a rough draft and test what readers remember.",
    category: "Copywriting",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "start-with-the-task",
        title: "1. Find the moment someone asks for help",
        paragraphs: [
          "Open the last message in which someone asked you for help with the task you support. Find the sentence that starts with “I’m trying to…” and copy the action into a private draft. Strip out names and details. If you have no messages yet, do the task yourself and write down the point where you reach for a second tab, a calculator or a colleague.",
          "That moment gives you a verb. A person sorting through a folder of receipts might be trying to find missing dates, prepare a monthly total or hand documents to an accountant. Those are three different openings. Choose the one your first session can actually deliver.",
        ],
      },
      {
        id: "tagline-formulas",
        template: true,
        title: "2. Draft three lines from the same notes",
        paragraphs: [
          "Write all three versions before picking one. In the first, let the reader recognize the material they already have. In the second, let them recognize themselves. In the third, give them a reason to care about the setting. Fill the brackets with ordinary words. If you keep reaching for a second comma, you may be squeezing two jobs into the line.",
          "Read each version beside the name that will appear above it. A directory card usually supplies the name already. Spend the available space on the detail a visitor would otherwise have to guess.",
        ],
        checklist: [
          "Input and output — Turn [what you have] into [what you need].",
          "Audience and action — Help [specific group] finish [recurring task].",
          "Action and constraint — [Do the job] while [a real limitation applies].",
        ],
      },
      {
        id: "edit-a-draft",
        title: "3. Edit a draft one decision at a time",
        paragraphs: [
          "Suppose your first pass reads “An innovative platform for smarter team communication.” Underline each word that would help someone picture a screen. Team suggests multiple people. Communication could mean a call, a document, a message or a presentation. The remaining words ask the reader to take your judgment on trust.",
          "Try “Turn team meeting notes into follow-up emails.” Now ask who gets the email and whether anything goes out automatically. If the user reviews the text, the word “draft” earns its place. If client meetings are the only supported format, name them.",
        ],
        example: { title: "A tighter second pass", text: "“Turn client meeting notes into a draft follow-up email.” A reader can now predict what they will bring, what they will receive and which part they still control." },
      },
      {
        id: "protect-the-meaning",
        title: "4. Keep the qualifier that matters",
        paragraphs: [
          "When space runs out, remove a soft modifier before dropping a condition. “Export invoices” and “Export paid invoices” set different expectations. “Works offline” is a substantial promise if sign-in or syncing requires a connection. Write the shortest honest version you can support today.",
          "Make a second draft for narrower surfaces. Cover the last few words with your hand. Does the beginning still tell a reader what happens? Front-load the task if the sentence currently begins with a long description of your company. Check the actual preview, since line breaks depend on the font and the width of the card.",
        ],
        links: [{ label: "Check how your tagline fits the launch page title", href: "/resources/launch-page-seo-checklist" }],
      },
      {
        id: "recall-test",
        title: "5. Run a blind recall test",
        paragraphs: [
          "Give two people who do the task a brief look at the line without a screenshot. Hide it and ask each person what they would need to bring and what they expect to have when they finish. Record their words before explaining anything. A polite “sounds useful” tells you much less than a wrong guess about the output.",
          "If the answers disagree, trace each guess to a specific word. “Report” might mean a downloadable spreadsheet to one person and a dashboard to another. Replace it with the actual format. Try the revised version with someone who has never seen your first draft.",
        ],
        links: [
          { label: "Recruit a small group of beta testers", href: "/resources/find-beta-testers" },
        ],
      },
      {
        id: "handoff",
        title: "6. Match the line to the first screen",
        paragraphs: [
          "Place the final line beside your first screenshot and the first action on the landing page. Circle the main noun in all three. If the tagline promises an email draft, the preview should show a draft and the action should help someone create or inspect one. A generic dashboard can wait.",
          "Keep a small note with the chosen sentence, the date and the misunderstanding you fixed. Revisit it after a workflow changes or when a new group of users consistently asks the same question. This gives future edits a reason beyond a desire to sound fresh.",
        ],
        links: [
          { label: "Plan a three-frame screenshot sequence", href: "/resources/product-launch-screenshots" },
        ],
      },
    ],
    sources: [],
  },
  {
    slug: "product-launch-screenshots",
    topic: "explain",
    title: "How to Choose Screenshots for a Product Launch",
    description: "Plan a three-frame walkthrough, write useful captions and check that the result still makes sense on a phone.",
    category: "Visual storytelling",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "visitor-question",
        title: "1. Write the question each frame should answer",
        paragraphs: [
          "Imagine opening a launch page in the middle of a busy day. You have time to inspect one image before deciding whether to continue. What would you want to see before creating an account? Write that question on a blank page. Then choose a screen where the answer is visible without a tour.",
          "For an export workflow the question might be “Will the columns match the file I need to send?” A successful export notification tells the viewer very little about that. A preview of the table, with the column names and two realistic rows in view, lets them judge the fit immediately.",
        ],
      },
      {
        id: "storyboard",
        template: true,
        title: "2. Plan a three-frame walkthrough",
        paragraphs: [
          "Start with the outcome. Then show where the information came from and the decision the person made along the way. Keep one small detail consistent across the sequence so the reader can follow it. A sample project called Cedar and a recurring date work well because they are easy to spot in different views.",
          "Three is a useful drafting constraint. If a single image answers the question, stop there. If an important permission or confirmation screen changes what happens, give it a frame of its own.",
        ],
        checklist: [
          "Frame one — What can I leave with? Show the finished output and one detail that makes it usable.",
          "Frame two — What do I bring? Show a small, believable sample of the starting material.",
          "Frame three — What can I control? Show one decision, its options and the effect of the selection.",
        ],
      },
      {
        id: "prepare-data",
        title: "3. Build a small sample that tells a consistent story",
        paragraphs: [
          "Create a clean workspace with invented names and records. Use enough material to reveal how the interface behaves. A list with a single perfect entry can hide the reason someone would need a filter. A list with six entries, including one that needs attention, gives you a specific decision to show.",
          "Keep the original values beside you while capturing. If your first image shows a total of 120, check that the visible inputs in the next frame add up. Close unrelated tabs and notifications. Look at the account menu, address bar, browser suggestions and side panels before saving the image. Recreate a scene if it contains private information.",
        ],
      },
      {
        id: "crop",
        title: "4. Choose a crop that preserves context",
        paragraphs: [
          "Save a clean original before editing. Make a copy and crop until the relevant control and its result are easy to find. Keep enough of the surrounding screen to establish what the viewer is looking at. A floating number without a label is a puzzle, even when it is beautifully typeset.",
          "Try a full-window version and a tighter alternative at the exact width of the destination. A wide desktop table may become unreadable on a small screen. You can show a smaller selection of columns if the caption makes the scope clear. Avoid rearranging controls into a layout a user can never reach.",
        ],
        links: [{ label: "Choose tools for capturing and editing launch images", href: "/resources/tools-for-solopreneurs" }],
      },
      {
        id: "captions",
        title: "5. Use captions to explain the decision",
        paragraphs: [
          "A good caption adds the fact that a still image leaves out. The label “Filters” already appears on the screen. Tell the viewer why the filter is set and what changed after applying it. If a result takes time or someone has to approve it, say so in the surrounding text.",
          "When the publishing surface supports alternative text, describe the information the image contributes in that context. If a table contains the key result, also state that result in normal page text. A person who skips the gallery should still understand what the workflow produced.",
        ],
        example: { title: "Caption for a review screen", text: "“Filtering the June report to unpaid invoices leaves two rows for follow-up. The export uses the same filter.” Check both parts against the real workflow before using a caption like this." },
      },
      {
        id: "phone-review",
        title: "6. Do a final pass on a phone",
        paragraphs: [
          "Open the published preview on a phone without zooming. Ask a reader to point to the result, explain where it came from and identify the choice they would make next. If they start pinching the screen to read the main label, try the tighter crop first.",
          "Finally, look at the images without captions and then read the captions without images. Each pass should tell a coherent story. Save the originals with the release date and a short note about the screen they document. That makes it easier to replace the right image after a design change.",
        ],
        links: [
          { label: "Draft the announcement that goes with the images", href: "/resources/product-launch-announcement" },
        ],
      },
    ],
    sources: [],
  },
  {
    slug: "launch-page-seo-checklist",
    topic: "publish",
    title: "A Launch Page SEO Checklist for Indie Makers",
    description: "Check your public URL, page title, internal links and indexing settings before launch. Learn where to look when a page is missing from Google.",
    category: "Search visibility",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "public-url",
        title: "1. Test the address a stranger will open",
        paragraphs: [
          "Copy the exact address you intend to share and open it in a browser where you are signed out. Follow any redirects and record the final address. Compare it with the link in your announcement. Old beta links sometimes land on a login screen that a signed-in maker never sees.",
          "In the browser’s Network panel, reload the page and inspect the final document request. Google’s technical requirements include a working page with an HTTP 200 response, access for Googlebot and content that can be indexed. A successful response alone can still contain a placeholder, an error message or an empty application shell. Read what the visitor actually receives.",
        ],
        links: [{ label: "Check the submission requirements for each launch directory", href: "/resources/startup-launch-directories" }],
      },
      {
        id: "indexing",
        title: "2. Check what you carried over from staging",
        paragraphs: [
          "A launch can change the domain while leaving a staging setting behind. Inspect the public page for a robots meta tag and the response headers for an X-Robots-Tag. Check whether an unintended noindex directive is present. Review the site’s robots.txt separately to see whether a crawler can fetch the address.",
          "Access and indexing are different questions. A crawler blocked from fetching a URL may never see a directive on that page. Keep private workspaces private. Limit this review to the public pages you intend people to find and inspect the deployed version again after making a change.",
        ],
        links: [
          { label: "Google Search technical requirements", href: "https://developers.google.com/search/docs/essentials/technical" },
        ],
      },
      {
        id: "canonical",
        title: "3. Choose one address for the same content",
        paragraphs: [
          "Write down the variants you have shared in testing. The same page might open with or without a trailing slash, on an old domain, or with a campaign parameter. Pick the address you would want someone to bookmark. Compare that choice with the canonical link in the page head, the address in your sitemap and your own navigation.",
          "Where two URLs genuinely contain the same material, consistent signals help Google select a representative version. Google may still choose a different one. Keep distinct tutorials and release notes separate when they answer different questions. Pointing every article to the homepage removes the distinction you worked to create.",
        ],
        example: { title: "A URL to compare", text: "If the newsletter links to /launch?source=letter and the page is identical to /launch, use the clean address for your internal links and check which URL the page names as canonical." },
      },
      {
        id: "title",
        title: "4. Read the title and opening paragraph together",
        paragraphs: [
          "Open the page in a tab beside three unrelated pages. Does the tab title identify the task? A title like “Welcome” gives the reader little to recognize later. Replace it with a short description of the subject and include your name if that helps distinguish the page.",
          "Compare the title with the most prominent heading and the first paragraph. A reader should recognize the same topic in all three, even if the wording varies. Write a concise meta description that explains what the visitor can do. Google can generate the visible title and snippet from several sources, so make the page itself a useful introduction.",
        ],
        links: [
          { label: "Edit a one-line description", href: "/resources/how-to-write-a-product-tagline" },
        ],
      },
      {
        id: "internal-links",
        title: "5. Make a path from an existing page",
        paragraphs: [
          "Start at your homepage and try to reach the new page without typing its address. Look for a place where the next step makes sense. A tutorial about preparing a file can link to the page that explains how to import it. Name the destination in the link so the reader can decide whether to follow.",
          "Inspect that link in the rendered HTML. Look for an anchor with an href pointing to the intended URL. A button wired only to a click handler gives a crawler less to work with. Include the preferred public URL in your sitemap and check that its spelling matches the link.",
        ],
        links: [
          { label: "Google’s guidance on crawlable links", href: "https://developers.google.com/search/docs/crawling-indexing/links-crawlable" },
        ],
      },
      {
        id: "after-publication",
        title: "6. Record what happens after publication",
        paragraphs: [
          "Use URL Inspection in Search Console for an address you manage. Compare the indexed version with a live test when you have made a recent change. Write down the inspection date, the selected canonical if available, and the issue you intend to address. Request indexing after a meaningful fix.",
          "Keep a distinction between discovery, indexing and traffic. A page can be indexed and attract few impressions. It can also appear often for a question the opening paragraph never answers. Check which queries lead to the page before rewriting it. Repeated crawl requests cannot guarantee inclusion or a particular position.",
        ],
        links: [
          { label: "Review the first week of a launch", href: "/resources/product-launch-retrospective" },
        ],
      },
    ],
    sources: [
      { label: "Canonical URLs", href: "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls" },
      { label: "Title links", href: "https://developers.google.com/search/docs/appearance/title-link" },
      { label: "Search snippets", href: "https://developers.google.com/search/docs/appearance/snippet" },
      { label: "Requesting a recrawl", href: "https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl" },
    ],
  },
  {
    slug: "product-launch-announcement",
    topic: "publish",
    title: "How to Write a Product Launch Announcement",
    description: "Adapt a single release brief into a community post, an email to beta testers and a short release note. Each template ends with one clear next step.",
    category: "Launch templates",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "brief",
        template: true,
        title: "1. Write the facts before the headline",
        paragraphs: [
          "Start by answering a question from someone who missed the last month of your work. What can they do today that they could not do last week? If the answer starts with a library upgrade or a design change, go one step further. Describe the difference a person will notice when they next do the task.",
          "Put the access conditions in the same draft. Write down who can use the change, what it costs, what they need before starting and which limitation they should know about. Use this short record to keep the facts consistent across a long post and a short email.",
        ],
        example: { title: "Release brief", text: "[Audience] can now [finish a task]. Previously they had to [old step]. Access requires [condition]. The first useful action is [action]. We still need feedback on [one uncertainty]." },
        links: [{ label: "Write the one-line product description for your brief", href: "/resources/how-to-write-a-product-tagline" }],
      },
      {
        id: "community-post",
        template: true,
        title: "2. Invite a specific community to try one thing",
        paragraphs: [
          "Read the community’s posting rules before drafting. Look at a recent discussion about the task and notice the language people use. If announcements are welcome, introduce your connection to the work in the opening lines. Explain the decision that led you to build it and give people enough context to contribute without leaving the conversation.",
          "Choose a question someone can answer from experience. “Any feedback?” leaves the reader responsible for designing the test. Asking which step they would still do manually gives them a starting point and can reveal a constraint you missed.",
        ],
        example: { title: "Community post template", text: "I built [change] after running into [specific obstacle] while [task]. You can try it with [sample or prerequisite] at [link]. It currently handles [scope]. Where would you still switch back to your usual process, and why?" },
      },
      {
        id: "email",
        template: true,
        title: "3. Give beta testers a reason to return",
        paragraphs: [
          "Someone who tried an earlier version already knows the basic idea. Use that space to close a loop. Refer to a recurring observation from the test, state what changed and tell them exactly where to pick up again. Avoid quoting a private conversation in a group message.",
          "Choose a subject line that will still make sense when someone searches their inbox next month. Mention the changed action. Send the note to people who asked to receive updates and keep the invitation optional. If the test now requires a new account or a paid plan, make that clear before the link.",
        ],
        example: { title: "Beta follow-up template", text: "Subject — You can now [action] in [workspace]. During testing we saw [obstacle]. We changed [specific step]. If you have [time], open [link] and try [task] again. A reply with the first confusing moment would help us choose the next fix." },
      },
      {
        id: "release-note",
        template: true,
        title: "4. Leave a useful record for returning users",
        paragraphs: [
          "A release note is often read weeks after the announcement. Give it a date and use the same labels a person will see on screen. Explain how the change affects existing work. If people need to update a setting, put the instruction before the background story.",
          "Keep a stable address for the note so that support replies can point to the relevant change. If you later revise the instructions, add a dated clarification near the affected step. A reader following an old email should still be able to tell what happened.",
        ],
        example: { title: "Release note template", text: "[Date] · [Action] is available to [group]. Open [location] and choose [control]. Existing [items] will [effect]. If you use [exception], continue with [alternative] until [condition]." },
      },
      {
        id: "check",
        title: "5. Read each version as a first-time visitor",
        paragraphs: [
          "Paste the draft into its destination and look at the preview. Check what appears before the text collapses. The first few lines should identify the task and any important restriction. Follow the link in a signed-out window, including the last step of any redirect.",
          "Ask one person to read the draft and tell you what they would do next. If they have to choose between joining a newsletter, trying a demo and booking a call, pick the action that answers your launch question. Save the other requests for later.",
        ],
        links: [
          { label: "Check the public landing page before sharing", href: "/resources/launch-page-seo-checklist" },
        ],
      },
      {
        id: "replies",
        title: "6. Plan the first reply before pressing publish",
        paragraphs: [
          "Reserve time to answer the first questions yourself. Keep a note of where each version appeared and what people expected from it. When the same misunderstanding appears twice, edit the sentence that caused it and record when you made the edit.",
          "Return to a conversation once you can explain what changed in response to a suggestion. Mention the specific improvement and how to try it. That follow-up gives someone who helped a reason to come back, even if they missed the original release.",
        ],
        links: [
          { label: "Turn replies into a first-week review", href: "/resources/product-launch-retrospective" },
        ],
      },
    ],
    sources: [],
  },
  {
    slug: "product-launch-retrospective",
    topic: "learn",
    title: "How to Run a First-Week Product Launch Retrospective",
    description: "Compare traffic sources, calculate first-use rates and decide what to change next with a one-page launch review template.",
    category: "Measurement",
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "question",
        title: "1. Choose the decision you need to make",
        paragraphs: [
          "Begin with the decision you will face on Monday morning. Should you spend the week improving the first visit, reaching a different audience or following up with people who already tried the workflow? Write down what evidence would change your mind. A question like this gives you a reason to leave most of the dashboard out of the meeting.",
          "Define a successful first use in plain language. Someone who opens an editor has started a task. Someone who saves a usable draft has finished one. Choose the smallest finished action that matters to the user and record how you will recognize it.",
        ],
      },
      {
        id: "cohort",
        title: "2. Give each visitor the same opportunity",
        paragraphs: [
          "Pick a window and a time zone for the launch week. Decide whether you are counting visitors, accounts or sessions. Use one unit consistently for a given calculation. If you can only see visits on one side and accounts on the other, keep those counts separate until you can connect them reliably.",
          "Now decide how long a new visitor has to finish the task. If you allow a full day, someone who arrives on Sunday evening needs until Monday evening. Either wait to complete the report or set aside that last group and mark it as incomplete. Apply the same rule to every channel.",
        ],
        checklist: [
          "Write the start and end times beside the numbers.",
          "Identify internal tests and repeated activity where you can do so reliably.",
          "Leave unknown sources in a separate row and document missing observations.",
        ],
      },
      {
        id: "source-comparison",
        title: "3. Compare the counts behind the percentages",
        paragraphs: [
          "Consider an illustrative week with two sources. A directory sent 80 distinct first-time visitors. Eight of them finished the task within a day. A small group discussion sent 12 first-time visitors and three finished. Assume each visitor appears in one group and the same observation rules apply.",
          "The directory led to more completions. The discussion had a higher observed first-use rate. Both statements are useful. Neither tells you whether the same people would have behaved differently if they had arrived through the other route. Write both counts beside each percentage before choosing where to invest another afternoon.",
        ],
        example: { title: "Worked calculation", text: "Directory — 8 ÷ 80 = 10%. Discussion — 3 ÷ 12 = 25%. Combined — 11 ÷ 92 ≈ 12%. Averaging 10% and 25% would give each group the same weight even though one brought many more visitors." },
        links: [{ label: "Compare the audiences of different launch directories", href: "/resources/startup-launch-directories" }],
      },
      {
        id: "friction",
        title: "4. Find one moment worth investigating",
        paragraphs: [
          "Trace the steps between arrival and completion. If most visitors leave before the first action, compare the promise in the announcement with the first screen. If many start and few finish, try completing the task from a new account with the same sample material a visitor would have.",
          "Add a short observation from a conversation beside the numbers. A person saying “I didn’t know which file to choose” suggests a testable change to the import step. It cannot explain every incomplete visit. Keep another possible explanation on the page so that a single vivid comment does not decide the entire roadmap.",
        ],
        links: [
          { label: "Plan a follow-up session with a tester", href: "/resources/find-beta-testers" },
        ],
      },
      {
        id: "review-template",
        template: true,
        title: "5. Fill in a one-page review",
        paragraphs: [
          "Give each entry a sentence or two. If you cannot fill in an entry, write what you would need to observe next time. This is particularly useful when tracking started halfway through launch week or the team changed the landing page between announcements.",
          "Keep the sheet somewhere you will see it before the next release. Put one person in charge of returning to it on the review date. For a solo launch, make that a calendar appointment with the sheet attached.",
        ],
        checklist: [
          "Question — Which decision did this launch need to inform?",
          "Window — Who was included, for how long and under which counting rules?",
          "Evidence — How many people arrived, started and completed the task?",
          "Observation — What did one person actually do or say?",
          "Uncertainty — Which assumption could change the interpretation?",
          "Action — What will change, who will do it and when will you check again?",
        ],
      },
      {
        id: "next-test",
        title: "6. Design one small follow-up",
        paragraphs: [
          "Choose one change that follows from the evidence. If visitors hesitate when choosing a file, provide a sample file beside the import action. Keep the rest of the path stable while you observe the next group. Record any other changes, particularly a different traffic source or a shift in who receives the invitation.",
          "At the next review, compare the original observation with what you see now. If the numbers are still small, describe the individual sessions and leave room for uncertainty. You can make a useful decision about the next conversation without declaring a permanent winner.",
        ],
        links: [
          { label: "Invite earlier testers back after a change", href: "/resources/product-launch-announcement" },
        ],
      },
    ],
    sources: [],
  },
];
