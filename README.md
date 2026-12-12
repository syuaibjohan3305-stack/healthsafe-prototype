# HealthSafe – digital clinic queue (prototype)

A clickable prototype of **HealthSafe**, a digital queue-management platform for private clinics. It covers every Must Have, Should Have and Could Have feature from the HealthSafe MoSCoW analysis.

> **Sample data only.** Nothing is saved: refresh the page or press **Reset demo** to start over.

**Live demo:** https://syuaibjohan3305-stack.github.io/healthsafe-prototype/

## Try it

Use the dark bar at the top to switch views: **Patient app**, **Reception**, **Doctor** and **TV display**. Turn on **Patient phone alongside** to watch a patient's phone update while you work on the clinic side.

A quick demo:

1. In the patient app, open a clinic, choose a doctor (or the general queue) and get a queue number.
2. In **Reception** or **Doctor**, complete or skip the patients ahead of you.
3. Watch the phone: you get "turn approaching", "you're next" and "it's your turn" alerts, and the TV display shows your number.

## What's inside

| View | What you can do |
| --- | --- |
| Patient app | Find a clinic, see doctors' profiles and working hours, join the general queue or a chosen doctor's queue, give a reason for the visit and where you are, and track the ticket (place in line, estimated wait, progress, updates). WhatsApp and SMS messages appear in the Messages tab. |
| Reception | Queue board with the general queue and one lane per doctor, walk-in registration, automatic doctor assignment, call again / skip / no-show / re-queue, doctor list, today's patients, reports, a notification log and notification settings, and registering a new clinic. |
| Doctor | Availability (available, on break, off duty), the current patient, the doctor's own queue, and editing working hours, breaks and profile. |
| TV display | A "Now serving" board for the waiting room. |

## How the queue works

- **Queue numbers:** `G-001`, `G-002` … for the general queue; `A-001`, `B-001` … for each doctor's own queue.
- **Automatic assignment:** when a doctor is available and free, they call the next patient in their own queue. Once their own queue is empty, they take the next general-queue patient in arrival order.
- **Alerts:** sent when only a few patients are ahead, when the patient is next, and when they are called. Each clinic can change the timing and wording in Notifications → Settings.
- **Estimated wait:** based on today's average consultation length, shown as a range.

## Run it locally

Open `index.html` in a browser. Or serve the folder, for example with `python -m http.server`, and visit http://localhost:8000.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The screens, written as one HTML template |
| `js/healthsafe.js` | Sample data and all queue logic |
| `js/dc-lite.js` | A small renderer for the template |
| `js/preact.umd.js` | [Preact](https://preactjs.com) 10, MIT licence (see `js/PREACT-LICENSE.txt`) |
