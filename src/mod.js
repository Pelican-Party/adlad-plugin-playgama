/**
 * @param {Object} [options]
 * @param {string[]} [options.allowedPlatforms] List of platform ids on which the game is allowed to run.
 * If this is omitted or an empty array is provided, all platforms are allowed.
 * If the game is running on an unsupported platform, an error message is shown and the game becomes unplayable.
 * This function exists to ensure playgame does not publish your game on third party platforms without your explicit consent.
 */
export function playgamaPlugin({
	allowedPlatforms = [],
} = {}) {
	let initializeCalled = false;
	let gameReady = false;

	const props = /** @type {const} */ ({
		bridge: "bridge",
		initialize: "initialize",
		platform: "platform",
		id: "id",
		sendMessage: "sendMessage",
		on: "on",
		advertisement: "advertisement",
		showInterstitial: "showInterstitial",
		interstitialState: "interstitialState",
		showRewarded: "showRewarded",
		rewardedState: "rewardedState",
		EVENT_NAME: "EVENT_NAME",
		AUDIO_STATE_CHANGED: "AUDIO_STATE_CHANGED",
		PAUSE_STATE_CHANGED: "PAUSE_STATE_CHANGED",
		INTERSTITIAL_STATE_CHANGED: "INTERSTITIAL_STATE_CHANGED",
		REWARDED_STATE_CHANGED: "REWARDED_STATE_CHANGED",
		storage: "storage",
		get: "get",
		set: "set",
	});

	// @ts-ignore We want to make sure that `props` remains an object.
	// Normally, terser would turn every property into a separate variable.
	// This would be fine for the first pass of minification, but if a user
	// were to bundle and minify this libarry with their own code, they will minify a second time
	// causing all these props to lose their quotes.
	// This can be an issue if the new bundle has property mangling enabled.
	// This if statement will never run, but rollup and terser will both think it
	// might and so the `props` opbject will remain an object.
	if (props > 0) console.log(props);

	/** @type {import("./types.js").PlaygamaBridge} */
	let bridge;
	let platform;

	/** @param {import("./types.js").InterstitialState} state */
	let resolveInterstitialClose = (state) => {}
	/** @type {Promise<import("./types.js").InterstitialState>} */
	let interstitialClosePromise = new Promise(resolve => {
		resolveInterstitialClose = resolve;
	});

	async function waitForInterstitialClose() {
		const state = bridge[props.advertisement][props.interstitialState];
		if (state == "closed" || state == "failed") return state;
		return await interstitialClosePromise;
	}

	/** @param {import("./types.js").RewardedState} state */
	let resolveRewardedClose = (state) => {}
	/** @type {Promise<import("./types.js").RewardedState>} */
	let rewardedClosePromise = new Promise(resolve => {
		resolveRewardedClose = resolve;
	});

	async function waitForRewardedClose() {
		const state = bridge[props.advertisement][props.rewardedState];
		if (state == "closed" || state == "failed" || state == "rewarded") return state;
		return await rewardedClosePromise;
	}

	const plugin = /** @type {const} @satisfies {import("$adlad").AdLadPlugin} */ ({
		name: "playgama",
		async initialize(ctx) {
			if (initializeCalled) {
				throw new Error("Playgama plugin is being initialized more than once");
			}
			initializeCalled = true;

			await ctx.loadScriptTag("https://bridge.playgama.com/v2/stable/playgama-bridge.js");

			bridge = globalThis[props.bridge];
			await bridge[props.initialize]();
			platform = bridge[props.platform];

			if (allowedPlatforms.length > 0 && !allowedPlatforms.includes(platform[props.id])) {
				setTimeout(() => {
					const html = `<!doctype html>
					<meta charset="utf-8">
					<title>Unsupported platform</title>
					<p>Unsupported platform</p>`;

					const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
					window.location.replace(url);
				}, 1);
				throw new Error("Unsupported platform");
			}

			platform[props.on](bridge[props.EVENT_NAME][props.AUDIO_STATE_CHANGED], isEnabled => {
				ctx.setNeedsMute(!isEnabled);
			});
			platform[props.on](bridge[props.EVENT_NAME][props.PAUSE_STATE_CHANGED], isPaused => {
				ctx.setNeedsPause(isPaused);
			});

			bridge[props.advertisement][props.on](bridge[props.EVENT_NAME][props.INTERSTITIAL_STATE_CHANGED], state => {
				console.log("interstitial state change: ", state);
				if (state == "closed" || state == "failed") {
					resolveInterstitialClose(state);
					interstitialClosePromise = new Promise(resolve => {
						resolveInterstitialClose = resolve;
					});
				}
			})

			bridge[props.advertisement][props.on](bridge[props.EVENT_NAME][props.REWARDED_STATE_CHANGED], state => {
				console.log("rewarded state change: ", state);
				if (state == "closed" || state == "failed" || state == "rewarded") {
					resolveRewardedClose(state);
					rewardedClosePromise = new Promise(resolve => {
						resolveRewardedClose = resolve;
					});
				}
			})
		},
		manualNeedsMute: true,
		manualNeedsPause: true,
		loadStop() {
			if (gameReady) return;
			gameReady = true;
			globalThis[props.bridge][props.platform][props.sendMessage]("game_ready");
		},
		async showFullScreenAd() {
			console.log("showFullScreenAd")
			bridge[props.advertisement][props.showInterstitial]();
			const finalState = await waitForInterstitialClose();
			console.log({finalState})
			if (finalState == "failed") {
				return {
					didShowAd: false,
					errorReason: "unknown",
				}
			}
			return {
				didShowAd: true,
				errorReason: null,
			}
		},
		async showRewardedAd() {
			console.log("showRewardedAd")
			bridge[props.advertisement][props.showRewarded]();
			const finalState = await waitForRewardedClose();
			console.log({finalState})
			if (finalState == "closed") {
				return {
					didShowAd: false,
					errorReason: "user-dismissed",
				}
			} else if (finalState == "rewarded") {
				return {
					didShowAd: true,
					errorReason: null,
				}
			}
			return {
				didShowAd: false,
				errorReason: "unknown",
			}
		},
		async setStorageItem(key, value) {
			await bridge[props.storage][props.set]([key], [value]);
		},
		async getStorageItem(key) {
			const [value] = await bridge[props.storage][props.get]([key]);
			return value;
		}
	});

	return plugin;
}

export default playgamaPlugin;
