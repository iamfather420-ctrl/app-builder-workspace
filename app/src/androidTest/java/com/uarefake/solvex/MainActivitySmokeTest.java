package com.uarefake.solvex;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.rule.ActivityTestRule;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;

import static androidx.test.espresso.Espresso.onView;
import static androidx.test.espresso.action.ViewActions.click;
import static androidx.test.espresso.action.ViewActions.scrollTo;
import static androidx.test.espresso.assertion.ViewAssertions.matches;
import static androidx.test.espresso.matcher.ViewMatchers.isDisplayed;
import static androidx.test.espresso.matcher.ViewMatchers.withText;
import static org.hamcrest.Matchers.containsString;

@RunWith(AndroidJUnit4.class)
public final class MainActivitySmokeTest {
    @Rule public ActivityTestRule<MainActivity> activity =
            new ActivityTestRule<>(MainActivity.class);

    @Test public void manualSaveCreatesLocalDraftWithoutSubmitting() {
        onView(withText("Save draft on this device")).perform(scrollTo(), click());
        onView(withText(containsString("Local draft saved"))).check(matches(isDisplayed()));
    }

    @Test public void submitRejectsMissingProblemTitleAndDescription() {
        onView(withText("Submit to SOLVEX / queue if offline")).perform(scrollTo(), click());
        onView(withText(containsString("Problem title must be 1–160 characters.")))
                .check(matches(isDisplayed()));
    }

    @Test public void daisySurfaceShowsUnavailableUntilAuthoritativeSessionIsLive() {
        onView(withText(containsString("Daisy unavailable"))).perform(scrollTo()).check(matches(isDisplayed()));
        onView(withText("Play Daisy canonical voice")).perform(scrollTo()).check(matches(isDisplayed()));
    }
}
