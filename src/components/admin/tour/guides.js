// Everything the walkthroughs say. To add one, add an entry to GUIDES.
//
// Guide: { id, title, about, keywords, path, steps }
// Step:
//   title, body   what the admin reads; one idea, plain words
//   target        what to highlight (see targets.js); none = centre of the screen
//   do            "Your turn": the action to take. Use with `act`.
//   act           the highlighted control can be used during the step
//   until         a target; the step moves on by itself once it is on the page
//   adds          a target; the step moves on once there is one more of these
//   press         one click does it, so Next may click for the admin
//   when          () => boolean; the step only applies if true
//   offer         id of a guide to run first ("Show me how")
//   path          page, if it differs from the guide's
//   sidebar       the target is in the sidebar (opens it on small screens)
import { hasRows, inTeamMember, inWedding } from './targets';

export const PAGES = {
  '/admin': 'Content (homepage)',
  '/admin/weddings': 'Weddings',
  '/admin/graduation': 'Graduation',
  '/admin/team': 'Our Team',
  '/admin/menu': 'Menu',
  '/admin/services': 'Services',
  '/admin/contact': 'Contact',
  '/admin/images': 'Media',
  '/admin/theme': 'Theme',
  '/admin/seo': 'SEO',
};

const SAVE = { css: '.admin-save-bar .admin-btn--primary' };
const save = (body = 'Nothing changes on the website until you save. The message in this bar tells you when it worked.') => ({
  title: 'Save your changes', body, target: SAVE, act: true, do: 'Press Save Changes, or Ctrl + S on your keyboard.',
});

/* ─────────────── The full tour ─────────────── */

export const OVERVIEW = {
  id: 'tour',
  title: 'Full tour',
  path: '/admin',
  steps: [
    { title: 'Welcome to your CMS', body: 'This is where you change what people see on the Studio50 website. I’ll show you what each part is for. You can leave at any time and pick up again later.' },
    { target: { nav: '/admin' }, title: 'Content: your homepage', body: 'The words and pictures on the homepage, your logo, and the footer shown on every page.' },
    { path: '/admin/menu', target: { nav: '/admin/menu' }, title: 'Menu', body: 'The links at the top of the website. Rename them, change their order, or add new ones.' },
    { path: '/admin/graduation', target: { nav: '/admin/graduation' }, title: 'Graduation', body: 'Everything on the Graduation page: photos, packages and prices, extra services and reels.' },
    { path: '/admin/weddings', target: { nav: '/admin/weddings' }, title: 'Weddings', body: 'One entry for each couple, with their schedule, photos, videos and password. You choose who can see each one.' },
    { path: '/admin/team', target: { nav: '/admin/team' }, title: 'Our Team', body: 'Your team members, each with their own portfolio page.' },
    { path: '/admin/services', target: { nav: '/admin/services' }, title: 'Services', body: 'The list of services you offer, with a short description of each.' },
    { path: '/admin/contact', target: { nav: '/admin/contact' }, title: 'Contact', body: 'Your phone number, WhatsApp, email and social media links. Change them here once and they update everywhere.' },
    { path: '/admin/theme', target: { nav: '/admin/theme' }, title: 'Theme', body: 'The colours, fonts and sizes used across the whole website.' },
    { path: '/admin/seo', target: { nav: '/admin/seo' }, title: 'SEO', body: 'Search keywords and the small icon shown in the browser tab.' },
    { path: '/admin/images', target: { nav: '/admin/images' }, title: 'Media', body: 'Pictures you have uploaded, kept in groups. You can add more or delete old ones.' },
    { target: { panel: 'Hero Section', head: true }, title: 'Pages are split into sections', body: 'Press a heading like this one to open it, and again to close it. Only what is inside belongs to that part of the website.' },
    { target: { css: '.admin-save-bar' }, title: 'Remember to save', body: 'Your changes are only on this screen until you press Save Changes. If you leave the page first, they are lost.' },
    { target: { css: '[data-tour="preview"]' }, title: 'Preview', body: 'See the saved website without leaving the CMS. Press any section in the preview to jump to where it is edited.' },
    { target: { css: '[data-tour="view-site"]' }, sidebar: true, title: 'View Site', body: 'Opens the real website in a new tab, exactly as your visitors see it.' },
    { target: { css: '[data-tour="help"]' }, title: 'Help is always here', body: 'Press Show me around whenever you’re unsure. It has tips for the page you’re on and step-by-step guides for common jobs.' },
  ],
};

/* ─────────────── Tips for each page ─────────────── */

const head = (panel, title, body) => ({ target: { panel, head: true }, title, body });
const tips = (path, steps) => ({ id: `tips:${path}`, title: 'Explain this page', about: 'What each part does', path, steps });

const TIPS = [
  tips('/admin', [
    head('Page Layout', 'Page Layout', 'Choose which sections show on the homepage, and in what order. Hiding a section keeps its text and pictures for later.'),
    head('Brand Info', 'Brand Info', 'Your business name and logo. The logo appears at the top of every page.'),
    head('Navigation', 'Navigation', 'The button at the right-hand end of the top menu: its words, and where it leads.'),
    head('Hero Section', 'Hero Section', 'The big picture and headline people see first. This is the part most worth keeping fresh.'),
    head('About Section', 'About Section', 'The text and picture that introduce your studio.'),
    head('Latest Content', 'Latest Content', 'Recent projects. Each one is either a set of photos or a video.'),
    head('Our Services', 'Our Services', 'The tall picture panels on the homepage. Each has a name, a picture and a description.'),
    head('Footer — Get in Touch', 'Footer', 'The “Get in Touch” area at the bottom of every page. Your phone number and links come from the Contact page.'),
    { target: { css: '.admin-save-bar' }, title: 'Save when you’re done', body: 'One save covers every section on this page.' },
  ]),
  tips('/admin/menu', [
    { target: { panel: 'Navigation Links' }, title: 'Your menu links', body: 'Each row is one link, in the order visitors see them: first the words, then where it leads. The arrows change the order and the cross removes a link.' },
    { target: { button: '+ Add Link' }, title: 'Add a link', body: 'Adds a new row at the bottom of the list for you to fill in.' },
    { target: SAVE, title: 'Save when you’re done', body: 'The menu on the website changes after you save.' },
  ]),
  tips('/admin/graduation', [
    head('Page Layout', 'Page Layout', 'Show, hide and reorder the parts of the Graduation page.'),
    head('Hero Section', 'Hero Section', 'The headline, the buttons and the videos playing behind them.'),
    head('Graduation Gallery', 'Graduation Gallery', 'Your main photos. Collections let visitors filter them, for example by university.'),
    head('Graduation Packages', 'Packages', 'Your packages and prices, what each includes, and the booking button.'),
    head('Additional Services & Custom Sessions', 'Additional services', 'Extras people can ask for on top of a package.'),
    head('Graduation Reels', 'Reels', 'Short videos visitors can swipe through.'),
    head('Latest Graduation Photos', 'Latest photos', 'A separate set of recent pictures, shown further down the page.'),
    { target: { button: 'View page' }, title: 'See the result', body: 'Opens the real Graduation page in a new tab. Save first, or you’ll see the old version.' },
  ]),
  tips('/admin/weddings', [
    { when: inWedding, target: { button: '← All weddings' }, act: true, press: true, until: { panel: 'Couples' }, title: 'You’re inside one wedding', body: 'Let’s go back to the list to look at the whole page.', do: 'Press All weddings.' },
    { target: { panel: 'Couples' }, title: 'Your couples', body: 'One row for each wedding. The label shows if it’s a draft or published. Manage opens it, and Preview shows the couple’s page.' },
    head('Weddings Page — Hero', 'The Weddings page itself', 'This and the sections below change the main Weddings page, not a couple’s page. Here you set its big picture and headline.'),
    head('Weddings Page — How It Works', 'How It Works', 'A couple’s love story, or a short introduction, followed by the numbered steps that explain your service.'),
    head('Weddings Page — Listed Weddings', 'Listed Weddings', 'The heading above the couples shown on the Weddings page.'),
    head('Weddings Page — Portfolio', 'Portfolio', 'Your best wedding pictures. Everyone can see these, so only use ones the couple is happy to share.'),
  ]),
  tips('/admin/team', [
    { when: inTeamMember, target: { button: '← All team members' }, act: true, press: true, until: { panel: 'Team Members' }, title: 'You’re inside one profile', body: 'Let’s go back to the list to look at the whole page.', do: 'Press All team members.' },
    { target: { panel: 'Homepage Section' }, title: 'The team section', body: 'The heading and text above your team on the homepage. The section only appears once at least one person is published.' },
    { target: { panel: 'Team Members' }, title: 'Your people', body: 'Press Edit to open a profile. The arrows change the order they appear in on the homepage.' },
    { target: SAVE, title: 'Save when you’re done', body: 'Adding, moving or deleting someone only counts after you save.' },
  ]),
  tips('/admin/services', [
    { target: { panel: 'Section Settings' }, title: 'Section settings', body: 'The small label and title for the services grid. The grid is optional: switch it on under Content, in Page Layout.' },
    { target: { panel: 'Live Preview' }, title: 'Preview', body: 'Shows how each service card looks as you type.' },
    { target: { css: '.svc-editor-card' }, title: 'One card per service', body: 'Its name, icon and description. If a homepage service panel has no description of its own, it uses the text of the service with the same name here.' },
  ]),
  tips('/admin/contact', [
    { target: { panel: 'Contact Details' }, title: 'How people reach you', body: 'These appear in the footer of every page. The WhatsApp link needs your number with its country code, such as https://wa.me/233…' },
    { target: { panel: 'Social Links' }, title: 'Social media', body: 'Choose the platform and paste the full address of your page.' },
    { target: { panel: 'Preview' }, title: 'Check it here', body: 'A quick look at your details before you save.' },
  ]),
  tips('/admin/images', [
    { target: { panel: 'Upload Image' }, title: 'Add pictures', body: 'Choose a group first, then pick one or more pictures from your computer. They upload straight away.' },
    { target: { panel: 'Uploaded Images' }, title: 'Pictures in this group', body: 'The three “Set as” buttons change the website immediately, with no save step. Pictures for couples’ weddings are private and never appear here.' },
  ]),
  tips('/admin/theme', [
    { target: { css: '.admin-theme-card' }, title: 'Colours, area by area', body: 'Open an area of the website, then press one of its colours to change it.' },
    { target: { css: '.admin-card--sticky' }, title: 'The colour picker', body: 'Drag to choose a colour, or type its code if your designer gave you one, such as #FB3131.' },
    { target: { panel: 'Fonts' }, title: 'Fonts', body: 'One font for headings and one for everything else.' },
    { target: { panel: 'Typography Scale' }, title: 'Text sizes', body: 'Small changes go a long way. Check the website on your phone after changing these.' },
    { target: { button: 'Reset Defaults' }, title: 'Start over', body: 'Puts back the original colours, fonts and sizes. It replaces your own, but only for good once you save.' },
    { target: { button: 'Save Theme' }, title: 'Save', body: 'On this page the save button is up here.' },
  ]),
  tips('/admin/seo', [
    { target: { panel: 'Search Engine' }, title: 'Search engine details', body: 'Keywords are used on the website. The page title and description are saved here, but the website currently uses its own fixed text for them.' },
    { target: { panel: 'Social Sharing (Open Graph)' }, title: 'Social sharing', body: 'These are saved too, but links shared on WhatsApp or Facebook currently show the website’s own fixed text and logo.' },
    { target: { panel: 'Browser & Icons' }, title: 'The browser tab icon', body: 'Leave both icons empty to use your logo. Theme Color tints the browser bar on some phones.' },
    { target: SAVE, title: 'Save when you’re done', body: 'This page doesn’t warn you about unsaved changes, so save before you leave.' },
  ]),
];

/* ─────────────── How-to guides ─────────────── */

/** Get from the Weddings list into one wedding. */
const openWedding = [
  { when: () => !inWedding() && !hasRows(), title: 'You need a wedding first', body: 'There are no weddings yet. I can show you how to create one, then come back to this.', offer: 'wedding-create' },
  { when: () => !inWedding(), target: { panel: 'Couples' }, act: true, until: { css: '.wed-tabs' }, title: 'Choose the wedding', body: 'Each row is one couple.', do: 'Press Manage next to the couple you want.' },
];
const openMember = [
  { when: () => !inTeamMember() && !hasRows(), title: 'You need a team member first', body: 'There is nobody in the list yet. I can show you how to add someone, then come back to this.', offer: 'team-add' },
  { when: () => !inTeamMember(), target: { panel: 'Team Members' }, act: true, until: { panel: 'Links & Enquiries' }, title: 'Choose the person', body: 'Each row is one team member.', do: 'Press Edit next to their name.' },
];
const FILES_SAVE_THEMSELVES = 'Uploading and deleting happen straight away. Captions, order and everything else you typed still need saving.';

export const GUIDES = [
  /* Content */
  {
    id: 'home-text', path: '/admin', title: 'Change the words on the homepage', about: 'Headline and introduction', keywords: 'text edit heading title write hero',
    steps: [
      { target: { panel: 'Hero Section', field: 'Headline' }, act: true, title: 'The headline', body: 'The biggest words on your website. Short works best.', do: 'Click in the box and type. Press Next when you’re happy.' },
      { target: { panel: 'Hero Section', field: 'Subheadline' }, act: true, title: 'The introduction', body: 'One or two sentences under the headline that say what you do.', do: 'Change the text if you’d like to.' },
      { target: { panel: 'Hero Section', field: 'CTA Button Text' }, act: true, title: 'The button', body: 'The words on the main button. Say what happens next, such as “Get in Touch”.', do: 'Change it, or leave it as it is.' },
      { target: { panel: 'About Section', field: 'About Text' }, act: true, title: 'About your studio', body: 'I’ve opened the About section for you. Other parts of the homepage work the same way: open the section, change the text.', do: 'Edit the text if you’d like to.' },
      save(),
      { target: { css: '[data-tour="preview"]' }, title: 'Check how it looks', body: 'After saving, press Preview to see the homepage with your new words.' },
    ],
  },
  {
    id: 'home-image', path: '/admin', title: 'Change the homepage pictures', about: 'The big pictures at the top', keywords: 'image photo upload background banner hero slideshow replace',
    steps: [
      { target: { panel: 'Hero Section', field: 'Gallery Images' }, act: true, title: 'The homepage slideshow', body: 'If there are pictures here, the homepage fades between them. Wide pictures work best.', do: 'Press the box or drag pictures onto it, and wait until they finish uploading. Use Remove on any you no longer want.' },
      { target: { panel: 'Hero Section', field: 'Background Image' }, act: true, title: 'Or use a single picture', body: 'This one is only used when the slideshow is empty. If you changed this and nothing happened, that’s why.', do: 'Press the box to upload. If there’s already a picture, press Replace under it.' },
      save('Your pictures have been uploaded, but the homepage keeps the old ones until you save.'),
    ],
  },
  {
    id: 'logo', path: '/admin', title: 'Change your logo', keywords: 'brand image picture name',
    steps: [
      { target: { panel: 'Brand Info', field: 'Logo' }, act: true, title: 'Your logo', body: 'Use a PNG or SVG with no empty space around it. Empty space makes the logo look small on the website.', do: 'Press the box to upload. If there’s already a logo, press Replace under it.' },
      { target: { panel: 'Brand Info', field: 'Brand Name' }, act: true, title: 'Your business name', body: 'Used in the copyright line at the bottom, and read aloud to visitors who can’t see the logo.', do: 'Check it’s right.' },
      save(),
    ],
  },
  {
    id: 'home-layout', path: '/admin', title: 'Show, hide or move homepage sections', keywords: 'order arrange layout reorder remove visible',
    steps: [
      { target: { panel: 'Page Layout' }, act: true, title: 'The homepage, top to bottom', body: 'The list is in the same order as the homepage. The tick shows or hides a section, and the arrows move it up or down.', do: 'Try moving or unticking something. You can always change it back.' },
      { title: 'Hidden doesn’t mean deleted', body: 'A hidden section keeps all its words and pictures. Tick it again whenever you want it back.' },
      save(),
    ],
  },
  {
    id: 'home-services', path: '/admin', title: 'Edit the service panels on the homepage', keywords: 'our services description image branding add',
    steps: [
      { target: { panel: 'Our Services', field: 'Heading' }, act: true, title: 'The section heading', body: 'The title above the service panels.', do: 'Change it if you’d like to.' },
      { target: { panel: 'Our Services', css: '.admin-item-card' }, act: true, title: 'One service', body: 'Its name, its description and its picture. Without a description, visitors only see the name.', do: 'Fill in this one. The others below work the same way.' },
      { target: { panel: 'Our Services', button: '+ Add Service' }, act: true, title: 'Add another', body: 'This puts a new, empty service at the end of the list.', do: 'Press it only if you want to add a service.' },
      save(),
    ],
  },
  {
    id: 'latest-content', path: '/admin', title: 'Add a project to Latest Content', about: 'A photo gallery or a video', keywords: 'gallery video photos upload project recent work',
    steps: [
      { target: { panel: 'Latest Content', button: '+ Add Image Gallery' }, act: true, press: true, adds: { panel: 'Latest Content', css: '.admin-item-card' }, title: 'Start a new project', body: 'This adds a photo project. If you have a video instead, press + Add Project Video beside it later.', do: 'Press + Add Image Gallery.' },
      { target: { panel: 'Latest Content', field: 'Title', last: true }, act: true, title: 'Name the project', body: 'This shows on the project’s card on the homepage.', do: 'Type a short title.' },
      { target: { panel: 'Latest Content', field: 'Gallery images', last: true }, act: true, title: 'Add the photos', body: 'The first photo becomes the cover. You can choose several at once.', do: 'Press the box and pick your photos, then wait for them to finish uploading.' },
      { target: { panel: 'Latest Content', button: 'Published', last: true }, act: true, title: 'Show or hide it', body: 'Untick this to keep the project hidden while you work on it.', do: 'Leave it ticked to show the project on the homepage.' },
      save(),
    ],
  },

  /* Weddings */
  {
    id: 'weddings-cover', path: '/admin/weddings', title: 'Make the Weddings page cover a slideshow', about: 'Main Weddings page, not a couple’s page', keywords: 'hero background video picture image slides position zoom crop phone',
    steps: [
      { when: inWedding, target: { button: '← All weddings' }, act: true, press: true, until: { panel: 'Couples' }, title: 'Back to the list', body: 'You’re inside one couple’s wedding at the moment.', do: 'Press All weddings.' },
      { target: { panel: 'Weddings Page — Hero', css: '.cover-editor .wed-admin-actions' }, act: true, title: 'Add pictures or videos', body: 'With two or more, the cover becomes a slideshow. You can have up to ten. Videos play without sound, so short clips work best.', do: 'Press the button and choose one or more files. Wait until they appear.' },
      { when: () => Boolean(document.querySelector('.cover-editor__frame')), target: { panel: 'Weddings Page — Hero', css: '.cover-editor__position' }, act: true, title: 'Position each one', body: 'Press a small picture or video above to choose it. Then drag it in the frame and use Zoom. Computer and Phone can each have their own position.', do: 'Check Phone too: most visitors will use one.' },
      save(),
    ],
  },
  {
    id: 'weddings-story', path: '/admin/weddings', title: 'Write the love story on the Weddings page', about: 'Main Weddings page, not a couple’s page', keywords: 'our love story text paragraph how it works steps hero',
    steps: [
      { when: inWedding, target: { button: '← All weddings' }, act: true, press: true, until: { panel: 'Couples' }, title: 'Back to the list', body: 'You’re inside one couple’s wedding at the moment.', do: 'Press All weddings.' },
      { target: { panel: 'Weddings Page — How It Works', field: 'Heading' }, act: true, title: 'The heading', body: 'The large title of this section, such as “Our Love Story”. The small label above it can hold the couple’s names.', do: 'Change it if you’d like to.' },
      { target: { panel: 'Weddings Page — How It Works', field: 'Description or story' }, act: true, title: 'The story', body: 'A long text gets its own wide, two-column section. A short one simply sits under the heading. Leave an empty line between paragraphs.', do: 'Type or paste the story.' },
      { target: { panel: 'Weddings Page — How It Works', css: '.admin-item-card' }, act: true, title: 'The steps below it', body: 'These explain how your service works. They appear under the story.', do: 'Change them if you’d like to.' },
      save(),
      { target: { button: 'View page' }, title: 'See the result', body: 'Opens the Weddings page in a new tab. Save first, or you’ll see the old version.' },
    ],
  },
  {
    id: 'wedding-create', path: '/admin/weddings', title: 'Create a wedding for a couple', about: 'Names, date and password', keywords: 'add new couple gallery entry',
    steps: [
      { when: inWedding, target: { button: '← All weddings' }, act: true, press: true, until: { panel: 'Couples' }, title: 'Back to the list', body: 'You’re inside another wedding at the moment.', do: 'Press All weddings.' },
      { target: { button: '+ New wedding' }, act: true, press: true, until: { button: 'Create wedding' }, title: 'Start a new wedding', body: 'Every couple gets their own entry and their own page.', do: 'Press + New wedding.' },
      { target: { field: 'Partner one' }, act: true, title: 'The first name', body: 'Names appear on the page and in the Weddings menu exactly as you type them.', do: 'Type the first partner’s name.' },
      { target: { field: 'Partner two' }, act: true, title: 'The second name', body: 'The page puts “&” between the two names for you.', do: 'Type the second partner’s name.' },
      { target: { field: 'Wedding date' }, act: true, title: 'The date', body: 'Shown on the couple’s page. The newest weddings come first in the menu.', do: 'Choose the date.' },
      { target: { field: 'Gallery password' }, act: true, title: 'The password', body: 'Guests need it to download photos, and to see anything you keep private. I’ve suggested one, or you can type your own.', do: 'Write it down now. It can’t be shown again later, only changed.' },
      { target: { field: 'Who can see this wedding?' }, act: true, title: 'Who can see it?', body: 'Public shows everything. “Event details public” keeps photos and videos behind the password. Private keeps everything behind it.', do: 'Pick one. You can change it at any time.' },
      { target: { button: 'Create wedding' }, act: true, until: { css: '.wed-tabs' }, title: 'Create it', body: 'The wedding starts as a draft, so nobody else can see it yet.', do: 'Press Create wedding. Or press Skip if you’re only looking.' },
      { title: 'What comes next', body: 'Once a wedding is created, add its cover, colours, schedule, RSVP contacts and photos, then publish it. Press More guides and I’ll take you through each one. Start with “Find your way around a couple’s page”.' },
    ],
  },
  {
    id: 'wedding-tabs', path: '/admin/weddings', title: 'Find your way around a couple’s page', about: 'What each tab is for', keywords: 'tabs navigation menu welcome our love story rsvp schedule settings where find lost organised structure',
    steps: [
      ...openWedding,
      { target: { css: '.wed-tabs' }, title: 'The same menu guests see', body: 'The first five tabs match the couple’s page, in the same order: Welcome, Our Love Story, Schedule, RSVP and Photographs. What you change in a tab shows in that part of the page. “Empty” means guests would find nothing there yet.' },
      { target: { tab: '', css: '.wed-tab[data-tab=""] .wed-tab__intro' }, title: 'Welcome', body: 'What guests see first: names, cover, welcome message, date, time, venue and countdown.' },
      { target: { tab: 'story', css: '.wed-tab[data-tab="story"] .wed-tab__intro' }, title: 'Our Love Story', body: 'Only the couple’s story is in here.' },
      { target: { tab: 'schedule', css: '.wed-tab[data-tab="schedule"] .wed-tab__intro' }, title: 'Schedule', body: 'The events of the day, the pictures under them and the weather. “Good to Know”, for directions and extra cards, is here too, and is off unless you tick it.' },
      { target: { tab: 'rsvp', css: '.wed-tab[data-tab="rsvp"] .wed-tab__intro' }, title: 'RSVP', body: 'Your message to guests, and the people they can call or WhatsApp.' },
      { target: { tab: 'photos', css: '.wed-tab[data-tab="photos"] .wed-tab__intro' }, title: 'Photographs', body: 'Videos, albums and all the pictures.' },
      { target: { tab: 'settings', css: '.wed-tab[data-tab="settings"] .wed-tab__intro' }, title: 'Sharing & Settings', body: 'Not a part of the page guests open. Here you publish the wedding, copy its link, change the password, choose who can see it and pick the colours.' },
      { target: SAVE, title: 'One save for every tab', body: 'You can move between the tabs without losing anything. Save Changes saves all of them together.' },
    ],
  },
  {
    id: 'wedding-event', path: '/admin/weddings', title: 'Add the schedule, pictures and weather', about: 'Events, times, pictures, weather', keywords: 'programme event time location map ceremony reception directions image photo weather forecast town rain sun',
    steps: [
      ...openWedding,
      { target: { panel: 'Event Schedule', button: '+ Add event' }, act: true, press: true, adds: { panel: 'Event Schedule', css: '.admin-item-card' }, title: 'Add part of the day', body: 'Add one event for each part, such as the ceremony, then the reception.', do: 'Press + Add event.' },
      { target: { panel: 'Event Schedule', css: '.admin-item-card', last: true }, act: true, title: 'Fill in the event', body: 'Give it a name and a start time. Leave the date empty if it’s on the wedding day. The page puts events in time order for you.', do: 'Type the name and choose the time.' },
      { target: { panel: 'Event Schedule', button: '+ Add event' }, act: true, title: 'Any more?', body: 'Repeat this for every part of the celebration.', do: 'Press + Add event for another, or Next if that’s all.' },
      { target: { panel: 'Good to Know', button: 'Show “Good to Know”' }, act: true, title: 'Good to Know (optional)', body: 'Adds the venue with a map button, the dress code, directions and any extra cards below the events. Without the tick, none of it shows on the page.', do: 'Tick it only if guests need this. Then fill in the boxes below it.' },
      { target: { panel: 'Pictures Under the Schedule', css: '.cover-editor .wed-admin-actions' }, act: true, title: 'Pictures under the schedule (optional)', body: 'You can add up to three. Once they appear, press one to choose it, then drag it to choose what shows.', do: 'Press + Add pictures, or Next to leave them out.' },
      { target: { panel: 'Weather on the Day', button: 'Show the weather' }, act: true, title: 'The weather', body: 'It shows before the RSVP and updates by itself: first what the date is usually like, then the forecast about nine days before.', do: 'Leave it ticked to show it.' },
      { target: { panel: 'Weather on the Day', field: 'Town' }, act: true, title: 'The right town', body: 'The town is taken from the venue and address.', do: 'If it’s wrong or missing, choose the nearest town.' },
      save(),
    ],
  },
  {
    id: 'wedding-cover', path: '/admin/weddings', title: 'Set the cover, date, time, venue and story', about: 'The top of a couple’s page', keywords: 'image picture video slideshow slides position zoom date time venue place timer countdown welcome message our story text bold italic format editor',
    steps: [
      ...openWedding,
      { target: { panel: 'Names & Cover', css: '.cover-editor .wed-admin-actions' }, act: true, title: 'The cover pictures and videos', body: 'These fill the top of the page. With two or more, they become a slideshow. Videos play without sound. The names sit at the bottom, so choose pictures with the faces in the upper half.', do: 'Press the button and choose one or more files. Wait until they appear.' },
      { when: () => Boolean(document.querySelector('.cover-editor__frame')), target: { panel: 'Names & Cover', css: '.cover-editor__position' }, act: true, title: 'Position each one', body: 'Press a small picture or video above to choose it. Then drag it in the frame and use Zoom. Computer and Phone can each have their own position.', do: 'Check Phone too: most guests will use one.' },
      { target: { panel: 'Welcome Message, Date & Venue', field: 'Welcome message' }, act: true, title: 'A short welcome', body: 'One or two sentences shown on the cover, under the names. Their full story goes in a box further down.', do: 'Type a short welcome, or leave it empty.' },
      { target: { panel: 'Welcome Message, Date & Venue', css: '.rich-text__bar' }, title: 'Make words bold', body: 'Every box for longer text has these buttons: bold, italic, underline and lists. Select some words, then press one. Clear removes the formatting.' },
      { target: { panel: 'Welcome Message, Date & Venue', field: 'Wedding date' }, act: true, title: 'The date', body: 'The countdown under the cover counts to this day. The B button shows the date in bold on the page.', do: 'Check the date is right.' },
      { target: { panel: 'Welcome Message, Date & Venue', field: 'Time' }, act: true, title: 'The time', body: 'It shows on the cover, and the countdown counts to the start time.', do: 'Choose when it starts. The end is optional.' },
      { target: { panel: 'Welcome Message, Date & Venue', field: 'Venue' }, act: true, title: 'The venue', body: 'It shows on the cover, after the date and time. Press B to make it bold.', do: 'Type the name of the place.' },
      { target: { panel: 'Welcome Message, Date & Venue', button: 'Show the countdown' }, act: true, title: 'Show or hide the countdown', body: 'After the wedding, the countdown changes by itself to “Happily married since”.', do: 'Leave it ticked to show it.' },
      { target: { panel: 'Their Story', field: 'Their story' }, act: true, title: 'Their story', body: 'Guests open it with “Our Love Story” in the couple’s menu. Leave an empty line between paragraphs, so it’s easy to read.', do: 'Type or paste the couple’s story.' },
      save(),
    ],
  },
  {
    id: 'wedding-colours', path: '/admin/weddings', title: 'Match a page to the wedding colours', about: 'Colour palette for one couple', keywords: 'color colors theme palette customise style design',
    steps: [
      ...openWedding,
      { target: { panel: 'Page Colours', css: '.wed-admin-presets' }, act: true, title: 'Start with a ready-made palette', body: 'Each one sets three colours that go well together. Studio50 puts back the normal colours.', do: 'Press the one closest to the couple’s theme.' },
      { target: { panel: 'Page Colours', css: '.wed-admin-colors' }, act: true, title: 'Or choose your own', body: 'The main colour is for buttons and links, the dark one for the countdown, and the tint goes behind the RSVP section.', do: 'Press a coloured square to pick, or type a code such as #9b2242.' },
      { target: { panel: 'Page Colours', css: '.wed-admin-sample' }, title: 'See how it looks', body: 'This small preview changes as you choose. Only this couple’s page is affected, never another couple’s.' },
      save(),
    ],
  },
  {
    id: 'wedding-rsvp', path: '/admin/weddings', title: 'Add RSVP contacts with WhatsApp', about: 'Who guests reply to', keywords: 'phone number contact person message reply invite guest photo',
    steps: [
      ...openWedding,
      { target: { panel: 'RSVP Contacts', field: 'RSVP message' }, act: true, title: 'A message to guests', body: 'Guests press RSVP in the couple’s menu to get here. This shows above the contacts, for example the date you need replies by.', do: 'Type a message, or leave it empty.' },
      { target: { panel: 'RSVP Contacts', button: '+ Add contact' }, act: true, press: true, adds: { panel: 'RSVP Contacts', css: '.admin-item-card' }, title: 'Add a person', body: 'Add everyone guests can reply to. Ask them first: their number will be visible on the page.', do: 'Press + Add contact.' },
      { target: { panel: 'RSVP Contacts', field: 'Photo', last: true }, act: true, title: 'Their picture', body: 'It appears on the left of their name. Without one, the page shows their initials.', do: 'Press Upload photo and wait until the picture appears.' },
      { target: { panel: 'RSVP Contacts', field: 'Contact name', last: true }, act: true, title: 'Their name', body: 'Guests see this next to the picture. You can add a role below it, such as “Bride’s sister”.', do: 'Type their name.' },
      { target: { panel: 'RSVP Contacts', field: 'Phone number', last: true }, act: true, title: 'Their number', body: 'Guests can tap it to call. The WhatsApp button uses it too, with a message already written. Only fill in the WhatsApp box if that number is different.', do: 'Type the number. Use the “Test it” link below to check it opens the right chat.' },
      save(),
    ],
  },
  {
    id: 'wedding-photos', path: '/admin/weddings', title: 'Upload and organise wedding photos', about: 'Upload, albums, cover, delete', keywords: 'gallery images pictures album cover caption remove order',
    steps: [
      ...openWedding,
      { target: { panel: 'Albums' }, act: true, title: 'Albums (optional)', body: 'Albums let guests filter the photos, such as Ceremony or Reception. Skip this if you don’t need them.', do: 'Press + Add album, name it, then save before you upload.' },
      { target: { panel: 'Photographs', css: '.admin-image-field' }, act: true, title: 'Upload the photos', body: 'Select as many as you like, up to 60MB each. The full-quality originals are kept.', do: 'Press the box or drag photos onto it, and stay on this page until they finish.' },
      { target: { panel: 'Photographs' }, act: true, title: 'Organise them', body: 'Drag a photo to move it, or use its arrows. You can add a caption, choose an album, press Cover to make it the first cover picture, or press the cross to delete it.', do: 'Tick several photos to move or delete them together.' },
      save(FILES_SAVE_THEMSELVES),
    ],
  },
  {
    id: 'wedding-videos', path: '/admin/weddings', title: 'Add videos to a wedding', about: 'Upload, YouTube or Vimeo', keywords: 'film youtube vimeo highlight upload',
    steps: [
      ...openWedding,
      { target: { panel: 'Videos', css: '.wed-admin-row' }, act: true, title: 'Two ways to add a video', body: 'Upload a file of up to 200MB, or paste a YouTube or Vimeo link. Links are better for long films.', do: 'Paste a link and press Add link, or press Upload video.' },
      { target: { panel: 'Videos' }, act: true, title: 'Name and order them', body: 'Give each video a title, such as “Wedding Highlights”. The arrows change the order.', do: 'Type a title for each video.' },
      save(FILES_SAVE_THEMSELVES),
    ],
  },
  {
    id: 'wedding-publish', path: '/admin/weddings', title: 'Publish a wedding and show it in the menu', keywords: 'live public visible dropdown hide unpublish',
    steps: [
      ...openWedding,
      { target: { panel: 'Visibility', field: 'Who can see this wedding?' }, act: true, title: 'Choose who can see it', body: 'Public shows everything to everyone. The other two choices keep some or all of it behind the password.', do: 'Pick what the couple agreed to.' },
      { target: { panel: 'Visibility', button: 'Show in the Weddings menu' }, act: true, title: 'Put it in the menu', body: 'With this ticked, the couple’s names appear under Weddings at the top of the website. Without it, only people with the link can find the page.', do: 'Tick it to show the couple in the menu.' },
      save('Save these choices before you publish.'),
      { target: { panel: 'Sharing & Access', css: '.wed-admin-actions' }, act: true, title: 'Publish it', body: 'Until you publish, only you can see the page. The same button later says Unpublish, which hides it again.', do: 'Press Publish wedding. It takes effect immediately.' },
      { target: { button: 'Preview page' }, title: 'See the page', body: 'Opens the couple’s page in a new tab. The preview shows you everything, including what other visitors need the password for.' },
    ],
  },
  {
    id: 'wedding-share', path: '/admin/weddings', title: 'Share a wedding, or change its password', about: 'Link, password, stop access', keywords: 'guests send whatsapp link preview thumbnail picture title revoke forgot reset security',
    steps: [
      ...openWedding,
      { target: { panel: 'Sharing & Access', field: 'Page link' }, act: true, title: 'The couple’s link', body: 'It’s simply their names, so it’s easy to read out or print. Send this to the couple. The page must be published before it works for them.', do: 'Press Copy link, then paste it into a message.' },
      { target: { panel: 'Link Preview', css: '.wed-admin-share' }, title: 'How the link looks in a chat', body: 'WhatsApp shows the couple’s names, date and a picture with the link. You can write your own title and text below it.' },
      { target: { panel: 'Link Preview', field: 'Picture' }, act: true, title: 'Choose the picture', body: 'It follows the first cover picture. You can press another one, or upload a different picture. Then drag it to choose what shows.', do: 'Press the picture you want, or Next to keep it.' },
      { target: { panel: 'Sharing & Access', field: 'Change password' }, act: true, title: 'Forgotten the password?', body: 'Nobody can look up the old one, but you can set a new one here. Everyone then has to enter the new password.', do: 'Only press Change if you want a new password.' },
      { target: { panel: 'Sharing & Access', css: '.wed-admin-actions' }, title: 'If something goes wrong', body: 'Revoke all access closes the page to everyone at once. Sign out all guests makes everyone enter the password again. Both take effect immediately, so I’ve locked these buttons during the guide.' },
    ],
  },

  /* Graduation */
  {
    id: 'grad-photos', path: '/admin/graduation', title: 'Manage the graduation gallery', about: 'Collections and photos', keywords: 'images upload pictures collection delete order',
    steps: [
      { target: { panel: 'Graduation Gallery', button: '+ Add collection' }, act: true, title: 'Collections', body: 'A collection is a group visitors can filter by, such as a university or a year. They are listed just above this button.', do: 'Press it to add one and type a name, or press Next if you have what you need.' },
      { target: { panel: 'Graduation Gallery', field: 'Upload photos' }, act: true, title: 'Add photos', body: 'New photos go into the collection chosen under “Show”, or into the first one if none is chosen.', do: 'Press the box and select your photos.' },
      { target: { panel: 'Graduation Gallery', css: '.grad-admin-photos' }, act: true, title: 'Organise them', body: 'Each photo can have a title, a caption and a collection. Use the arrows to move it and Delete to take it off the page.', do: 'Make any changes you want.' },
      save(),
    ],
  },
  {
    id: 'grad-packages', path: '/admin/graduation', title: 'Update packages and prices', keywords: 'price cost offer booking money package',
    steps: [
      { target: { panel: 'Graduation Packages', field: 'Currency symbol' }, act: true, title: 'The currency', body: 'Shown in front of every price, so don’t type it again in the prices.', do: 'Check it’s right.' },
      { target: { panel: 'Graduation Packages', css: '.admin-item-card' }, act: true, title: 'One package', body: 'Its name, price, number of photos and length. Under “Included services”, put each item on its own line.', do: 'Update the price or anything else here. The other packages are below.' },
      { target: { panel: 'Graduation Packages', button: '+ Add' }, act: true, title: 'Add another package', body: 'The new package appears at the end of the list, ready to fill in.', do: 'Press it only if you want another package.' },
      save('New prices appear on the website as soon as you save, so check them once more.'),
    ],
  },
  {
    id: 'grad-reels', path: '/admin/graduation', title: 'Add a graduation reel', about: 'Short vertical video', keywords: 'video upload clip',
    steps: [
      { target: { panel: 'Graduation Reels', button: '+ Add' }, act: true, press: true, adds: { panel: 'Graduation Reels', css: '.admin-item-card' }, title: 'Add a reel', body: 'Reels are short, upright videos, like on Instagram or TikTok.', do: 'Press the button to add one.' },
      { target: { panel: 'Graduation Reels', css: '.admin-item-card', last: true }, act: true, title: 'Upload the video', body: 'MP4 works best. The cover picture is optional and shows before the video plays.', do: 'Press the video box, choose your file and give it a title.' },
      save(),
    ],
  },

  /* Team */
  {
    id: 'team-add', path: '/admin/team', title: 'Add a team member', about: 'Profile and photo', keywords: 'staff person profile new portfolio',
    steps: [
      { when: inTeamMember, target: { button: '← All team members' }, act: true, press: true, until: { panel: 'Team Members' }, title: 'Back to the list', body: 'You’re inside another profile at the moment.', do: 'Press All team members.' },
      { target: { button: '+ Add team member' }, act: true, press: true, until: { panel: 'Links & Enquiries' }, title: 'Add someone', body: 'This opens an empty profile. It stays hidden until you publish it.', do: 'Press + Add team member.' },
      { target: { panel: 'Profile', field: 'Full name' }, act: true, title: 'Their name', body: 'You need a name before you can save. It also becomes the address of their page.', do: 'Type their full name.' },
      { target: { panel: 'Profile', field: 'Position' }, act: true, title: 'Their job', body: 'Shown under their name on the homepage.', do: 'Type their job title.' },
      { target: { panel: 'Profile', field: 'Profile photograph' }, act: true, title: 'Their photo', body: 'A clear picture of their face, taller than it is wide, looks best.', do: 'Press the box and choose a photo.' },
      { target: { panel: 'Profile', field: 'Short introduction' }, act: true, title: 'A short introduction', body: 'One or two sentences for their card on the homepage. The longer biography goes further down.', do: 'Write a line or two.' },
      { target: { panel: 'Profile', button: 'Publish' }, act: true, title: 'Publish the profile', body: 'Nobody sees the profile until this is ticked.', do: 'Tick it when the profile is ready.' },
      save(),
    ],
  },
  {
    id: 'team-project', path: '/admin/team', title: 'Add work to someone’s portfolio', keywords: 'project photos video gallery member',
    steps: [
      ...openMember,
      { target: { panel: 'Portfolio Projects', button: '+ Add photo project' }, act: true, press: true, adds: { panel: 'Portfolio Projects', css: '.admin-item-card' }, title: 'Add a project', body: 'This adds a photo project. For a video, use the button beside it instead.', do: 'Press + Add photo project.' },
      { target: { panel: 'Portfolio Projects', field: 'Project title', last: true }, act: true, title: 'Name it', body: 'The title shows on the project’s card.', do: 'Type a title.' },
      { target: { panel: 'Portfolio Projects', field: 'Project images', last: true }, act: true, title: 'Add the pictures', body: 'The first picture is the cover.', do: 'Press the box and choose the pictures.' },
      save(),
    ],
  },

  /* Menu */
  {
    id: 'menu-links', path: '/admin/menu', title: 'Change the website menu', about: 'Rename, move, add or remove links', keywords: 'navigation link order header',
    steps: [
      { target: { panel: 'Navigation Links', css: '.admin-social-row' }, act: true, title: 'One link', body: 'The first box is what visitors read. The second is where the link takes them. The arrows move it, and the cross removes it.', do: 'Try changing the name. Nothing happens on the website until you save.' },
      { target: { button: '+ Add Link' }, act: true, press: true, adds: { panel: 'Navigation Links', css: '.admin-social-row' }, title: 'Add a link', body: 'The new link goes at the end of the menu. If you don’t want one, you can remove it again with the cross.', do: 'Press + Add Link.' },
      { target: { panel: 'Navigation Links', css: '.admin-social-row', last: true }, act: true, title: 'Set it up', body: 'Give it a name and choose where it goes. Keep names short: a long menu gets crowded.', do: 'Fill in the row, or press the cross to remove it.' },
      { title: 'About the Weddings link', body: 'It opens a list of couples by itself. You choose which couples appear in each wedding, under Visibility.' },
      save(),
    ],
  },

  /* Services */
  {
    id: 'services-edit', path: '/admin/services', title: 'Add or edit a service', keywords: 'description icon photography offer',
    steps: [
      { target: { css: '.svc-editor-card' }, act: true, title: 'One service', body: 'Its name, icon and description. The homepage panel with the same name uses this description if it has none of its own.', do: 'Change the text here. Each service has its own card.' },
      { target: { button: '+ Add Service' }, act: true, title: 'Add a service', body: 'The new service appears at the bottom of the page.', do: 'Press it only if you want to add one.' },
      { title: 'Showing it on the homepage', body: 'The tall panels on the homepage are edited under Content, in Our Services. Add the service there too, so it gets a picture.' },
      save(),
    ],
  },

  /* Contact */
  {
    id: 'contact-edit', path: '/admin/contact', title: 'Update your phone, WhatsApp or email', keywords: 'number address contact details',
    steps: [
      { target: { panel: 'Contact Details', field: 'Phone Number' }, act: true, title: 'Phone number', body: 'Visitors on a phone can tap this to call you.', do: 'Type your number.' },
      { target: { panel: 'Contact Details', field: 'WhatsApp Link' }, act: true, title: 'WhatsApp', body: 'This must be a link, not just a number. Take off the first 0 and add 233: 050 134 5492 becomes https://wa.me/233501345492.', do: 'Check your link has this shape.' },
      { target: { panel: 'Contact Details', field: 'Email' }, act: true, title: 'Email', body: 'Where enquiries should go.', do: 'Check the spelling.' },
      save(),
    ],
  },
  {
    id: 'contact-social', path: '/admin/contact', title: 'Add your social media links', keywords: 'instagram facebook tiktok youtube linkedin',
    steps: [
      { target: { panel: 'Social Links', button: '+ Add Link' }, act: true, press: true, adds: { css: '.contact-social-row' }, title: 'Add a link', body: 'Add one for each account you want visitors to find.', do: 'Press + Add Link.' },
      { target: { css: '.contact-social-row', last: true }, act: true, title: 'Choose and paste', body: 'Open your page on that platform, copy its full address, and paste it here.', do: 'Pick the platform, then paste the address.' },
      save(),
    ],
  },

  /* Media */
  {
    id: 'media-upload', path: '/admin/images', title: 'Upload or delete pictures', keywords: 'image photo library remove manage file',
    steps: [
      { target: { panel: 'Upload Image', field: 'Category' }, act: true, title: 'Choose a group', body: 'Groups keep your pictures tidy. The list below shows the pictures in the one you choose.', do: 'Pick the group that fits.' },
      { target: { panel: 'Upload Image', field: 'Select Image' }, act: true, title: 'Choose your pictures', body: 'Up to 10MB each, and you can select several. Large ones are made smaller for you, so the website stays fast.', do: 'Press Choose Files and select your pictures.' },
      { target: { panel: 'Uploaded Images' }, title: 'Use or delete them', body: 'The “Set as” buttons change the website immediately. Before you delete: the “in use” label only checks the homepage, so make sure the picture isn’t used on another page, such as Graduation.' },
      { title: 'There’s an easier way', body: 'You don’t have to come here first. Everywhere the CMS asks for a picture, you can upload it right there.' },
    ],
  },

  /* Theme */
  {
    id: 'theme-colours', path: '/admin/theme', title: 'Change the website’s colours', keywords: 'color colour brand theme design font',
    steps: [
      { target: { css: '.admin-theme-card' }, act: true, title: 'Pick an area', body: 'Each card is one part of the website. This one is the top menu.', do: 'Press one of the coloured squares.' },
      { target: { css: '.admin-card--sticky' }, act: true, title: 'Choose the colour', body: 'Drag inside the square, or type a colour code. Make sure text is still easy to read against its background.', do: 'Try a colour.' },
      { target: { button: 'Save Theme' }, act: true, title: 'Save it', body: 'Visitors keep seeing the old colours until you save. If you don’t like the new ones, refresh the page instead of saving.', do: 'Press Save Theme to keep your colours.' },
    ],
  },

  /* SEO */
  {
    id: 'tab-icon', path: '/admin/seo', title: 'Change the browser tab icon', keywords: 'favicon icon logo browser',
    steps: [
      { target: { panel: 'Browser & Icons', field: 'Favicon' }, act: true, title: 'The tab icon', body: 'The tiny picture in the browser tab. Use a simple square image. If you leave it empty, your logo is used.', do: 'Press the box to upload an icon.' },
      { target: { panel: 'Browser & Icons', field: 'Apple Touch Icon' }, act: true, title: 'The iPhone icon', body: 'Shown when someone adds your website to their iPhone’s home screen.', do: 'Upload the same picture, or leave it empty.' },
      save('Browsers remember the old icon for a while, so it may take some time to change.'),
    ],
  },
];

const ALL = [OVERVIEW, ...TIPS, ...GUIDES];
export const findGuide = (id) => ALL.find((g) => g.id === id);
export const tipsFor = (path) => TIPS.find((g) => g.path === path);
export const guidesFor = (path) => GUIDES.filter((g) => g.path === path);
