import { goto } from '$app/navigation';
import { editHref, meetingId, pageHref, todaysMeeting } from './wiki.svelte';

class Ui {
	newPageOpen = $state(false);
	newPageNs = $state('');
	drawerOpen = $state(false);
	meetingDateOpen = $state(false);

	newPage(ns = '') {
		this.newPageNs = ns;
		this.newPageOpen = true;
	}

	/** Open today's meeting if it exists, otherwise start a new one from the template. */
	meetingToday() {
		const today = todaysMeeting();
		if (today) return goto(editHref(today.id));
		return this.meetingOn(new Date());
	}

	/** Ask which day the meeting was, then start its verbale. */
	newMeeting() {
		this.meetingDateOpen = true;
	}

	meetingOn(date: Date) {
		return goto(editHref(meetingId(date), '?template=verbale'));
	}

	open(id: string) {
		return goto(pageHref(id));
	}
}

export const ui = new Ui();
