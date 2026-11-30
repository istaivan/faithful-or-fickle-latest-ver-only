#include "FfxRaidSubsystem.h"
#include "FfxKernel.h"

int32 UFfxRaidSubsystem::StartLives() const { return static_cast<int32>(ffx_start_lives()); }
int32 UFfxRaidSubsystem::StarRating(int32 LivesLeft, int32 ServiceTotal) const {
	return static_cast<int32>(ffx_star_rating(
		static_cast<unsigned int>(FMath::Max(0, LivesLeft)), ServiceTotal));
}
