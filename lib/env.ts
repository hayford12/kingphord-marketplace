/** The test version online: made-up salons, no SMS, and sign-in codes shown on screen for the sample people only.
 *  Setting up SMS turns it off by itself, so it can't be left on in the real app. */
export const demo = () => process.env.DEMO === '1' && !process.env.ARKESEL_API_KEY;
export const appUrl = () => process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000';
export const SAMPLE = [['+233305550100', 'the salon owner'], ['+233245550110', 'Abena, who works at the salon'], ['+233555550142', 'Adwoa, who works alone'], ['+233205550199', 'the admin']] as const;
