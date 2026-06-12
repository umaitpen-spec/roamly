package com.umaitpen.travelx.service;

import com.umaitpen.travelx.model.SavedPlan;
import com.umaitpen.travelx.repository.SavedPlanRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class SavedPlanService {

    private static final int MAX_PLANS_PER_TRIP = 3;

    private final SavedPlanRepository savedPlanRepository;

    public List<SavedPlan> getPlansByTripId(Long tripId) {
        return savedPlanRepository.findByTripIdOrderByCreatedAtAsc(tripId);
    }

    public Optional<SavedPlan> getPlanById(Long planId) {
        return savedPlanRepository.findById(planId);
    }

    public int getSavedPlanCount(Long tripId) {
        return (int) savedPlanRepository.countByTripId(tripId);
    }

    public boolean canSaveMorePlans(Long tripId) {
        return getSavedPlanCount(tripId) < MAX_PLANS_PER_TRIP;
    }

    @Transactional
    public SavedPlan saveRenderedPlan(Long tripId, String renderedHtmlContent) {
        int currentCount = getSavedPlanCount(tripId);
        if (currentCount >= MAX_PLANS_PER_TRIP) {
            throw new IllegalStateException("Maximum " + MAX_PLANS_PER_TRIP + " plans already saved for this trip.");
        }

        String planName = "Plan " + (currentCount + 1);

        SavedPlan savedPlan = SavedPlan.builder()
                .tripId(tripId)
                .planName(planName)
                .renderedHtmlContent(renderedHtmlContent)
                .build();

        return savedPlanRepository.save(savedPlan);
    }

    @Transactional
    public void deletePlan(Long planId) {
        savedPlanRepository.deleteById(planId);
    }
}