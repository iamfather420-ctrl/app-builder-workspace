package com.uarefake.solvex;

import android.content.Intent;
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

import static org.junit.Assert.assertEquals;

@RunWith(AndroidJUnit4.class)
public final class WorkspaceActivitySmokeTest {
    @Rule public ActivityTestRule<WorkspaceActivity> activity =
            new ActivityTestRule<>(WorkspaceActivity.class, true, false);

    @Test public void integratedWorkspaceExposesCoreModulesAndDaisyNavigationWorks() {
        Intent launch = new Intent();
        launch.putExtra(WorkspaceActivity.EXTRA_URL, "https://uarefake.space/");
        launch.putExtra(WorkspaceActivity.EXTRA_TITLE, "SOLVEX Workspace");
        activity.launchActivity(launch);

        onView(withText("Home")).perform(scrollTo()).check(matches(isDisplayed()));
        onView(withText("Intake")).perform(scrollTo()).check(matches(isDisplayed()));
        onView(withText("Operators")).perform(scrollTo()).check(matches(isDisplayed()));
        onView(withText("Execution")).perform(scrollTo()).check(matches(isDisplayed()));
        onView(withText("Run/Test")).perform(scrollTo()).check(matches(isDisplayed()));
        onView(withText("Proofs")).perform(scrollTo()).check(matches(isDisplayed()));
        onView(withText("Verification")).perform(scrollTo()).check(matches(isDisplayed()));
        onView(withText("Daisy")).perform(scrollTo(), click());
        assertEquals("https://uarefake.space/#daisy-assistant", activity.getActivity().lastRequestedUrlForTest());
    }
}
