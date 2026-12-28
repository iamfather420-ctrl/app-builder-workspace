package com.uarefake.solvex;

import android.content.Intent;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.rule.ActivityTestRule;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;

import static androidx.test.espresso.Espresso.onView;
import static androidx.test.espresso.assertion.ViewAssertions.matches;
import static androidx.test.espresso.matcher.ViewMatchers.isDisplayed;
import static androidx.test.espresso.matcher.ViewMatchers.withText;

@RunWith(AndroidJUnit4.class)
public final class WorkspaceActivitySmokeTest {
    @Rule public ActivityTestRule<WorkspaceActivity> activity =
            new ActivityTestRule<>(WorkspaceActivity.class, true, false);

    @Test public void integratedWorkspaceExposesCoreSolvexModules() {
        Intent launch = new Intent();
        launch.putExtra(WorkspaceActivity.EXTRA_URL, "https://uarefake.space/terminal");
        launch.putExtra(WorkspaceActivity.EXTRA_TITLE, "SOLVEX Workspace");
        activity.launchActivity(launch);

        onView(withText("Home")).check(matches(isDisplayed()));
        onView(withText("Intake")).check(matches(isDisplayed()));
        onView(withText("Daisy")).check(matches(isDisplayed()));
        onView(withText("Paradox Engine")).check(matches(isDisplayed()));
        onView(withText("Execution")).check(matches(isDisplayed()));
        onView(withText("Proofs")).check(matches(isDisplayed()));
        onView(withText("Ledger")).check(matches(isDisplayed()));
        onView(withText("Marketplace")).check(matches(isDisplayed()));
        onView(withText("Cart")).check(matches(isDisplayed()));
        onView(withText("Registry")).check(matches(isDisplayed()));
        onView(withText("Clean Web")).check(matches(isDisplayed()));
    }
}
