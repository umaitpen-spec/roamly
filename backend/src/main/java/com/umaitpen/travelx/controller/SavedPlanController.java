package com.umaitpen.travelx.controller;

import com.umaitpen.travelx.model.SavedPlan;
import com.umaitpen.travelx.service.SavedPlanService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/trips/{tripId}/saved-plans")
@RequiredArgsConstructor
public class SavedPlanController {

    private static final Logger log = LoggerFactory.getLogger(SavedPlanController.class);
    private final SavedPlanService savedPlanService;

    @GetMapping
    public ResponseEntity<?> listSavedPlans(@PathVariable Long tripId) {
        try {
            List<SavedPlan> plans = savedPlanService.getPlansByTripId(tripId);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "plans", plans,
                    "count", plans.size()
            ));
        } catch (Exception e) {
            log.error("Error listing saved plans for trip {}: {}", tripId, e.getMessage());
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "error", e.getMessage()
            ));
        }
    }

    @PostMapping
    public ResponseEntity<?> saveRenderedPlan(
            @PathVariable Long tripId,
            @RequestBody Map<String, String> request) {
        try {
            String renderedHtml = request.get("renderedHtml");
            if (renderedHtml == null || renderedHtml.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of(
                        "success", false,
                        "error", "Missing 'renderedHtml' field"
                ));
            }

            if (!savedPlanService.canSaveMorePlans(tripId)) {
                return ResponseEntity.badRequest().body(Map.of(
                        "success", false,
                        "error", "Maximum 3 plans already saved for this trip."
                ));
            }

            SavedPlan saved = savedPlanService.saveRenderedPlan(tripId, renderedHtml);
            log.info("✅ Saved plan '{}' for trip {} (id={})", saved.getPlanName(), tripId, saved.getId());

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", saved.getPlanName() + " saved successfully!",
                    "plan", saved
            ));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "error", e.getMessage()
            ));
        } catch (Exception e) {
            log.error("Error saving plan for trip {}: {}", tripId, e.getMessage(), e);
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "error", "Failed to save plan: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/{planId}")
    public ResponseEntity<?> getSavedPlan(@PathVariable Long tripId, @PathVariable Long planId) {
        try {
            return savedPlanService.getPlanById(planId)
                    .map(plan -> ResponseEntity.ok(Map.of(
                            "success", true,
                            "plan", plan
                    )))
                    .orElse(ResponseEntity.notFound().build());
        } catch (Exception e) {
            log.error("Error fetching saved plan {}: {}", planId, e.getMessage());
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "error", e.getMessage()
            ));
        }
    }

    @DeleteMapping("/{planId}")
    public ResponseEntity<?> deleteSavedPlan(@PathVariable Long tripId, @PathVariable Long planId) {
        try {
            savedPlanService.deletePlan(planId);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Plan deleted successfully"
            ));
        } catch (Exception e) {
            log.error("Error deleting saved plan {}: {}", planId, e.getMessage());
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "error", e.getMessage()
            ));
        }
    }
}