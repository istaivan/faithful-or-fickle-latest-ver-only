/* ffx_kernel.c — Faithful Or Fickle run mastery numbers (C99).
 * ONE home for start lives + star rating (lives + house service).
 * Synced into ue5/Source/FaithfulOrFickle/Private/.
 */

unsigned int ffx_start_lives(void) { return 9u; }

/* 3★: 7+ lives and MODEL+ service (>=115)
 * 2★: 4+ lives OR ADEQUATE+ service (>=60)
 * 1★: otherwise
 */
unsigned int ffx_star_rating(unsigned int lives_left, int service_total) {
    if (lives_left >= 7u && service_total >= 115) return 3u;
    if (lives_left >= 4u || service_total >= 60) return 2u;
    return 1u;
}
