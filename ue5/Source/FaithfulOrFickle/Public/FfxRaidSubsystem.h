#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "FfxRaidSubsystem.generated.h"

/** Faithful Or Fickle — kernel-sourced lives + run mastery stars. */
UCLASS()
class FAITHFULORFICKLE_API UFfxRaidSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()
public:
	UFUNCTION(BlueprintCallable, Category = "FaithfulOrFickle") int32 StartLives() const;
	UFUNCTION(BlueprintCallable, Category = "FaithfulOrFickle") int32 StarRating(int32 LivesLeft, int32 ServiceTotal) const;
};
