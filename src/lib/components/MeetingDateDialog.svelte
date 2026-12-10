<script lang="ts">
	import Dialog from './Dialog.svelte';
	import { ui } from '#lib/ui.svelte.ts';
	import { formatDate, isoDate, meetingDate, pageHref, pageIndex } from '#lib/wiki.svelte.ts';

	let date = $state('');

	const day = (offset: number) => {
		const d = new Date();
		return isoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset));
	};
	const today = $derived(ui.meetingDateOpen ? day(0) : '');
	const yesterday = $derived(ui.meetingDateOpen ? day(-1) : '');

	$effect(() => {
		if (ui.meetingDateOpen) date = day(0);
	});

	const chosen = $derived(meetingDate(date));
	const existing = $derived(chosen ? pageIndex.meetings.find((m) => m.date && isoDate(m.date) === date) : undefined);

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!chosen) return;
		ui.meetingDateOpen = false;
		ui.meetingOn(chosen);
	}
</script>

<Dialog bind:open={ui.meetingDateOpen} title="Nuovo verbale" icon="calendar_month">
	<form id="meetingdate" class="stack" onsubmit={submit}>
		<div class="chips">
			<button type="button" class="chip" class:selected={date === today} onclick={() => (date = today)}>Oggi</button>
			<button type="button" class="chip" class:selected={date === yesterday} onclick={() => (date = yesterday)}>Ieri</button>
		</div>
		<div class="field">
			<label for="md-date">Data della riunione</label>
			<input id="md-date" type="date" bind:value={date} required />
			<span class="supporting">{chosen ? formatDate(chosen) : 'Scegli il giorno in cui si è fatta la riunione.'}</span>
		</div>
		{#if existing}
			<p class="body-s note">
				<span class="icon">info</span>
				<span>C’è già un verbale di questo giorno: <a href={pageHref(existing.id)} onclick={() => (ui.meetingDateOpen = false)}>{existing.title}</a>. Se crei, ne fai uno nuovo.</span>
			</p>
		{/if}
	</form>
	{#snippet actions()}
		<button class="btn text" onclick={() => (ui.meetingDateOpen = false)}>Annulla</button>
		<button class="btn filled" form="meetingdate" type="submit" disabled={!chosen}>Crea</button>
	{/snippet}
</Dialog>

<style>
	.chips {
		display: flex;
		gap: 8px;
	}
	.note {
		display: flex;
		align-items: flex-start;
		gap: 8px;
		margin: 0;
	}
	.note .icon {
		font-size: 18px;
	}
</style>
