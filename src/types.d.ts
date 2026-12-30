import type { ViverseProfile } from "./mod.js";

type PlatformEventParameters = {
	audio_state_changed: (isEnabled: boolean) => void;
	pause_state_changed: (isPaused: boolean) => void;
}

export type InterstitialState = "loading" | "opened" | "closed" | "failed";
export type RewardedState = "loading" | "opened" | "closed" | "rewarded" | "failed";

type AdvertisementEventParameters = {
	interstitial_state_changed: (state: InterstitialState) => void;
	rewarded_state_changed: (state: RewardedState) => void;
}

export type PlaygamaBridge = {
	initialize: () => Promise<void>;
	platform: {
		id: string;
		sendMessage(message: string): void;
		on<T extends keyof PlatformEventParameters>(eventName: T, cb: PlatformEventParameters[T]): void;
	},
	advertisement: {
		showInterstitial(placement?: string): void;
		showRewarded(placement?: string): void;
		on<T extends keyof AdvertisementEventParameters>(eventName: T, cb: AdvertisementEventParameters[T]): void;
		interstitialState: InterstitialState;
		rewardedState: RewardedState;
		rewardedPlacement: string;
	},
	storage: {
		set(keys: string[], values: unknown[]): Promise<void>;
		get(keys: string[]): Promise<unknown[]>;
	},
	EVENT_NAME: {
		AUDIO_STATE_CHANGED: "audio_state_changed";
		PAUSE_STATE_CHANGED: "pause_state_changed";
		INTERSTITIAL_STATE_CHANGED: "interstitial_state_changed",
		REWARDED_STATE_CHANGED: "rewarded_state_changed"
	}
}

declare global {
	var bridge: PlaygamaBridge;
}

export {};
