package com.uarefake.solvex;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.rule.ActivityTestRule;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;

import static androidx.test.espresso.Espresso.onView;
import static androidx.test.espresso.action.ViewActions.click;
import static androidx.test.espresso.assertion.ViewAssertions.matches;
import static androidx.test.espresso.matcher.ViewMatchers.isDisplayed;
import static androidx.test.espresso.matcher.ViewMatchers.withText;
import static org.hamcrest.Matchers.containsString;

@RunWith(AndroidJUnit4.class)
public final class MainActivitySmokeTest {
    @Rule public ActivityTestRule<MainActivity> activity =
            new ActivityTestRule<>(MainActivity.class);

    @Test public void manualSaveCreatesLocalDraftWithoutSubmitting() {
        onView(withText("Save draft on this device")).perform(click());
        onView(withText(containsString("LOCAL_DRAFT"))).check(matches(isDisplayed()));
    }

    @Test public void submitRejectsMissingProblemTitleAndDescription() {
        onView(withText("Submit to SOLVEX / queue if offline")).perform(click());
        onView(withText(containsString("Add a problem title and description before submitting")))
                .check(matches(isDisplayed()));
    }
}
