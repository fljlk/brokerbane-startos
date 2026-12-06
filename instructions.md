# brokerbane

## Documentation

- [brokerbane README](https://github.com/fljlk/brokerbane/blob/main/README.md) — mailboxes by provider, sending pace, replies, the vault and the language model.

## What you get on StartOS

- One interface, **Dashboard**: the brokerbane web app, where you add the people in your household, connect their mailboxes, review the letters and follow the brokers' replies.
- Two actions: **Microsoft Sign-in**, which sets your own Microsoft app for Outlook.com and Hotmail mailboxes, and **Reset Password**, for a forgotten instance password.

## Getting set up

1. Open the **Dashboard** interface.
2. Choose your **instance password**. Make it long and write it down: it unlocks the vault where brokerbane keeps mailbox passwords, sign-in tokens and the language model key, and if you lose it those secrets must be entered again.
3. In **Settings**, enter who the letters are from (full legal name, email, and where you live). Then connect a mailbox (the README's "Your mailbox" section lists what each provider needs), or choose hands-off: brokerbane writes the letters and you send them from your own mail app.
4. Optionally, in **Settings, Language model**, choose a model for the chat agent; everything else works without one. A model on your own network keeps your details there; a hosted one receives your name, email, city and the brokers' replies.
5. On the **Brokers** page, refresh the broker list. California's registry loads by itself; the page explains how to import Oregon's, Texas's and Vermont's. Then write the first letters from the **Outbox**, and accept the weekly routine on the **Overview** page.

Letters go out a few a day on purpose, so your mail provider does not block you: a first round can take weeks. The Outbox shows today's count.

## After every restart: unlock the vault

The vault locks whenever brokerbane restarts (including server reboots, updates and restores), when you sign out or press **Lock now**, and after the idle time you set. Sign in to the **Dashboard** to unlock it. Until you do, sending letters and reading the inbox wait; everything else carries on.

## Outlook.com and Hotmail mailboxes

brokerbane connects Outlook.com mailboxes with Microsoft's device-code sign-in: you approve it on a Microsoft page, and no password is stored. It needs a Microsoft app of your own, so it is off until you set one up:

1. Register a Microsoft Entra app as the brokerbane README's "Your mailbox" section describes, and copy its Application (client) ID.
2. Run the **Microsoft Sign-in** action and paste the ID. brokerbane restarts, so unlock the vault again afterwards.

To turn Microsoft sign-in off again, run the action with the field empty.

## Restores and a forgotten password

After a restore, sign in with the password that was in use when the backup was made.

If you have lost the password, stop brokerbane and run the **Reset Password** action. It discards every stored secret (mailbox passwords, sign-in tokens, the model key) and signs everyone out, but keeps your people, letters and history. Then start brokerbane, open the **Dashboard**, choose a new password and enter the secrets again.

## Connections brokerbane makes

brokerbane connects to your mail provider, to California's broker registry when you refresh the list, and to a hosted language model if you chose one. If you publish brokerbane through a tunnel to keep your home IP address private, send its outbound traffic through that tunnel too; otherwise those services see your home IP address.
