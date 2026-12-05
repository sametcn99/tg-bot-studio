import type { ModuleGuide } from './module-guides';

export const communityGuides = {
  connections: {
    prerequisites:
      'Add the running bot to the group or channel. Grant the rights required by the feature you will use. For private destinations, use the numeric chat ID.',
    setup: [
      'Open Chat Connections. Import discovered chats with Find groups, or add a supported destination using its chat ID or public username.',
      'Confirm the chat title, type, status and Telegram identity. Open connection settings to configure an individual chat, or the chat workspace to add features.',
      'Enable the connection and select it in features that send to or listen in a chat.',
    ],
    operation: [
      'Sync works from chats the bot has discovered through Telegram updates. A numeric group or channel ID is required by features that match live events or manage subscriptions.',
      'Use Scan Accounts when you need optional history import. A scan account is a Telegram user account with access to the group and its history.',
      'A bot can be limited to one active supergroup from Chat Connections. Deactivating or removing a Studio connection does not remove the bot from Telegram.',
    ],
    example:
      'Connect a supergroup for discussions and a channel for announcements. Enable Welcome for the supergroup and select the channel in Scheduler.',
    troubleshooting: [
      'If a chat is missing, verify membership, generate an update or enter its numeric ID. Check posting rights for channels and topic permissions for forums.',
      'If a chat picker hides an entry, confirm it is active and its chat type satisfies the feature’s requirements.',
    ],
    related: ['welcome', 'file-search', 'scheduler', 'support'],
    extraScreens: ['chat', 'chat-add', 'chat-settings', 'scan-accounts', 'scan-wizard'],
  },
  welcome: {
    prerequisites:
      'Connect a group or supergroup and let the bot receive membership updates. Give it permission to delete messages if you enable cleanup.',
    setup: [
      'Enable the module for the bot, then add a group entry and turn on the greeting for that chat.',
      'Write the greeting and use placeholders such as {mention} and {group_name}. Add optional media and inline buttons. Enable and compose a separate goodbye if needed.',
      'Decide whether to replace previous welcomes or delete greetings after a delay. Test an actual join and leave in a test group.',
    ],
    operation: [
      'Greeting messages are formatted as HTML. If media fails or markup is invalid, the bot can fall back to text. Join and leave updates allow greetings even when Telegram hides service messages.',
      'Select join and leave service-message removal separately. Welcome and Captcha can run together and emit separate messages.',
    ],
    example:
      'Greet new members by name, add a Rules button and remove the old greeting when a new member joins.',
    troubleshooting: [
      'Check that the target is a connected group with its own active override. A channel cannot receive group welcome events.',
      'If cleanup fails, confirm the bot has deletion rights and that the chosen deletion delay is within the supported range.',
    ],
    related: ['connections', 'rules', 'captcha', 'media-library'],
  },
  crm: {
    prerequisites:
      'The bot must be running and receiving member interactions before the audience fills.',
    setup: [
      'Open Audience CRM for the bot. Search by display name, username or Telegram ID, then use tag filters to narrow the list.',
      'Open a member record to edit tags and internal notes. Review language, points and recent activity from the listing.',
      'Choose CSV or JSON to export the current filtered audience.',
    ],
    operation: [
      'Subscriber profiles are maintained by bot interactions. The points balance also supports Referrals, Quizzes, Reactions and compatible Mini Apps.',
      'Tags organize the CRM and can be assigned by flows. Broadcast targeting uses its own language and activity filters.',
    ],
    example:
      'Tag interested members “Workshop beta”, record their preferences in Notes and export the tagged list as CSV.',
    troubleshooting: [
      'A member may be missing until Telegram delivers their first bot interaction. If a deleted profile returns, it was recorded again on a subsequent interaction.',
      'When exported totals differ from the unfiltered audience, check active search and tag filters, which are applied to the export.',
    ],
    related: ['broadcast', 'referrals', 'reactions', 'flows'],
    extraScreens: ['member-record'],
  },
  rules: {
    prerequisites:
      'Enable the module for a connected group. Use a bot with a public username for links that open its private chat.',
    setup: [
      'Set the rules in the chat workspace or use /setrules as an authorized administrator. Decide between a public reply and private delivery.',
      'Set the button label for private rules and add {rules} to a welcome template when you want the same link in each greeting.',
      'Run /rules as a member and follow the private button through Telegram if private mode is on.',
    ],
    operation: [
      '/rules displays the current group rules. /resetrules clears them. Administrators can use /privaterules and /setrulesbutton for presentation.',
      'Rules support the same HTML subset as other templates. Each configured group keeps its own text and settings.',
    ],
    example:
      'Add conduct and posting rules for Workshop Commons and place its Rules link in the group greeting.',
    troubleshooting: [
      'If /rules reports that none are set, verify that the saved text belongs to the current chat.',
      'For private delivery, follow the deep link and start the same bot in Telegram. Verify the button points to its current username.',
    ],
    related: ['welcome', 'connections'],
  },
  quizzes: {
    prerequisites:
      'Connect the target group, activate the feature there and allow the bot to send polls.',
    setup: [
      'Open the Quizzes tab and add a question, answer options, one correct option and the point reward.',
      'Save the quiz and use the configured trigger in the target group, normally /quiz.',
      'Answer from a test member account and inspect the result with /scoreboard or in the points interfaces.',
    ],
    operation: [
      'The bot sends a non-anonymous Telegram quiz so answers can be attributed. Correct answers feed the shared points ledger.',
      'The trigger selects a quiz from the bot’s configured questions. Reaction Analytics is a separate tab with its own settings.',
    ],
    example:
      'Ask members about the next workshop topic and award 10 points for the correct answer.',
    troubleshooting: [
      'If no poll appears, check the chat activation, configured command, saved questions and poll permissions.',
      'Check that the selected correct option matches the exact saved order and that the answer is attributable to a member.',
    ],
    related: ['reactions', 'crm', 'referrals'],
  },
  giveaways: {
    prerequisites:
      'Add the bot as an administrator in each required channel so it can verify participation. Register those channels in Chat Connections.',
    setup: [
      'Create a giveaway with a title, prize details, winner count and any required channels.',
      'Set an end time for the automatic draw or leave it blank for a manual draw. Choose whether to notify winners.',
      'Announce /giveaway and test the Participate button as a member before the deadline.',
    ],
    operation: [
      'The bot verifies required-channel membership before registering an entry. Review participant totals in Studio.',
      'The draw uses a seeded selection from the participant list. Giveaway winners are independent of the points leaderboard.',
    ],
    example:
      'Draw two notebook winners from members of Atlas Bulletin at the close of the workshop.',
    troubleshooting: [
      'If participation fails despite membership, confirm the bot is an administrator in the selected channel.',
      'If the giveaway has no closing time, use the manual draw control. If it has one, allow for the periodic scheduler.',
    ],
    related: ['connections', 'broadcast'],
    extraScreens: ['giveaway-editor'],
  },
  referrals: {
    prerequisites:
      'Use a bot with a public username and known subscribers who can share personal links.',
    setup: [
      'Enable referrals and set the points awarded per successful referral plus the leaderboard size.',
      'Share the pattern t.me/<bot_username>?start=ref_<telegram_user_id> with existing subscribers.',
      'Test with a different member opening the link and starting the bot. Use /top to review standings.',
    ],
    operation: [
      'Attribution happens from the /start payload. The referrer needs to be known to the bot, and duplicate or self-attribution is ignored.',
      'Referral rewards go into the shared points balance visible in CRM and compatible loyalty apps.',
    ],
    example:
      'Award 25 points when a new member starts the bot through another subscriber’s referral link.',
    troubleshooting: [
      'If no points appear, check the link’s bot username, the referrer’s ID and whether the invitee already had a referral attributed.',
      'Referral point awards are not automatically reversed after onboarding.',
    ],
    related: ['crm', 'mini-apps', 'start-menu'],
  },
  'message-score': {
    prerequisites:
      'Connect the source groups. Make the bot an administrator or configure BotFather privacy so the bot can receive member messages. Give it posting rights in each leaderboard destination.',
    setup: [
      'Enable scoring for each source chat. Set the relative weights for messages, replies and media.',
      'Select a period, then choose the destination chats and compose the leaderboard using a header, row template, footer, medals and parse mode.',
      'Preview each destination, then use Send now or create a one-time, hourly, daily or weekly schedule.',
    ],
    operation: [
      'Activity is tallied per day. Member messages, replies and media contribute separately according to their weight. Bots and service messages are excluded.',
      'The leaderboard supports today, seven days, thirty days and all time. Recurring time-of-day schedules use the bot’s timezone. Notification settings apply to the outbound message.',
    ],
    example:
      'Give replies double weight and schedule the seven-day standings to the bulletin channel every Friday evening.',
    troubleshooting: [
      'For an empty leaderboard, check the selected source, the period and the bot’s ability to read member messages.',
      'If the preview works but posting fails, check destination permissions. If the delivery time is off, verify the timezone in bot settings.',
    ],
    related: ['connections', 'scheduler', 'social-rating', 'achievements'],
  },
  reactions: {
    prerequisites:
      'Enable the module for a connected chat and make the bot an administrator where Telegram requires that to deliver reaction updates.',
    setup: [
      'Open Reaction Analytics and enable the feature for the selected chat.',
      'Set points per reaction if visible member reactions should earn points.',
      'Have a test member react with a standard emoji on a fresh post and check the reaction summary.',
    ],
    operation: [
      'Emoji counts summarize observed reaction activity. Identifiable member reactions can contribute to the shared balance.',
      'Anonymous, paid and custom reactions cannot be scored by this module. It begins accumulating when the bot receives the corresponding updates.',
    ],
    example:
      'Measure thumbs-up and celebration reactions on workshop posts and award a point to identifiable reactors.',
    troubleshooting: [
      'Check the bot’s admin status and confirm the chat delivers message_reaction updates. Use standard emoji and a visible member identity for the test.',
      'Old reactions do not populate the dashboard retroactively. Test on a new post.',
    ],
    related: ['quizzes', 'crm', 'social-rating'],
  },
  achievements: {
    prerequisites:
      'Connect a group and activate Achievements in its chat workspace. For a member-facing view, publish a Member profile or Achievements Mini App for the relevant group.',
    setup: [
      'Open the achievement editor in the chat workspace. Add a title, description, condition and threshold. Upload an optional icon.',
      'Decide whether to send an unlock notice and configure message text, HTML, button label and deletion delay.',
      'Configure the Telegram launch URL and try /profile or /achievements from the target group.',
    ],
    operation: [
      'Achievements compare member activity with the selected condition. The Member profile Mini App shows progress and awards for its configured chat.',
      'Achievement definitions and thresholds belong to the chat. Social rating is configured separately when an award depends on that activity.',
    ],
    example:
      'Create “Conversation starter” for 25 messages and send an unlock notification with a button to the group’s member profile.',
    troubleshooting: [
      'If progress does not update, check the threshold, group selection and feature that supplies the activity.',
      'If the profile cannot open or is empty, verify the app’s Telegram link, group membership and that the Mini App targets the same chat.',
    ],
    related: ['social-rating', 'message-score', 'mini-apps'],
    extraScreens: ['award-editor', 'app-profile', 'app-achievements'],
  },
  'social-rating': {
    prerequisites:
      'Enable Social rating in a connected group and let the bot observe group messages and reaction updates.',
    setup: [
      'Set gratitude words and the emoji members can use to give thanks. Decide whether reaction awards should produce chat notices.',
      'Customize the award, balance, standings and moderator messages. Set notice expiration and rank medals if needed.',
      'Reply to another member’s message with a configured gratitude phrase, then try /rating and /toprating.',
    ],
    operation: [
      'A member can award a point on another member’s message through a configured phrase or reaction. Repeated or self-awards are ignored.',
      'Authorized moderators can use /minus on a member message and /undo_minus to reverse a penalty. The Member profile Mini App shows group standing and achievement progress.',
    ],
    example:
      'Use “thanks” and 🙏 to reward help in Workshop Commons and display standings in its Member profile.',
    troubleshooting: [
      'If an award is ignored, check that it targets another member and is the first qualifying award for that message from that sender.',
      'For missing reaction awards, confirm Telegram supplies identifiable reaction updates to this bot and the emoji matches the configured one.',
    ],
    related: ['achievements', 'mini-apps', 'message-score', 'reactions'],
    extraScreens: ['app-standings'],
  },
  'ai-member-profiles': {
    prerequisites:
      'Choose a target group in AI Assistant and enable member memory there. Use a working AI provider for automatic collection.',
    setup: [
      'Open AI member profiles and locate the record by group and member identity.',
      'Review the stored preferred name and facts. Edit the name or rewrite facts one per line when necessary.',
      'Save the revised record, or remove it when the member’s profile should be cleared.',
    ],
    operation: [
      'Profiles are scoped to a chat and member. The assistant can collect facts when member memory is enabled.',
      'Members can use /me and /forget to inspect or remove their stored information in the supported Telegram conversation.',
    ],
    example:
      'Correct a member’s preferred name and remove an outdated fact from their Workshop Commons record.',
    troubleshooting: [
      'If the editor has no rows, check that member memory is enabled for the intended chat and qualifying messages have reached the assistant.',
      'If a deleted profile later reappears, check whether automatic memory is still enabled for that chat.',
    ],
    related: ['ai-assistant', 'connections'],
  },
} satisfies Record<string, ModuleGuide>;
