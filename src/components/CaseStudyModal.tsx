'use client'

import React, { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, X } from 'lucide-react'
import { Heading, Text } from '@/components/ui'
import Link from 'next/link'
import { trackCaseStudyOpen, trackEvent } from '@/lib/tracking'
import { fundingCalculatorLink } from '@/lib/funding-calculator-link'
import { COLORS as BRAND_COLORS } from '@/lib/colors'

interface CaseStudy {
  amount: string
  fundingType?: string
  title: string
  company: string
  description: string
  fullStory?: string
}

interface CaseStudyModalProps {
  isOpen: boolean
  onClose: () => void
  caseStudy: CaseStudy | null
}

export const CaseStudyModal: React.FC<CaseStudyModalProps> = ({ isOpen, onClose, caseStudy }) => {
  // Track case study modal opens
  useEffect(() => {
    if (isOpen && caseStudy) {
      trackCaseStudyOpen(caseStudy.title, caseStudy.amount)
    }
  }, [isOpen, caseStudy])

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  // Close modal on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    if (isOpen) {
      window.addEventListener('keydown', handleEscape)
    }
    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen, onClose])

  if (!caseStudy) return null

  const calculatorLink = caseStudy.fundingType
    ? fundingCalculatorLink({ amount: caseStudy.amount, fundingType: caseStudy.fundingType })
    : null

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
            style={{ zIndex: 1000 }}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-0 flex items-center justify-center p-4 pointer-events-none"
            style={{ zIndex: 1001 }}
          >
            <div className="pointer-events-auto bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto flex flex-col">
              {/* Content */}
              <div className="relative">
                {/* Close Button - Absolute positioned */}
                <button
                  onClick={onClose}
                  className="absolute top-6 right-6 p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500 hover:text-gray-700 z-10"
                  aria-label="Close modal"
                >
                  <X size={24} />
                </button>

                <div className="p-8 md:p-10">
                  {/* Title with Amount */}
                  <Heading size="h2" className="!my-4">
                    {caseStudy.amount} {caseStudy.title}
                  </Heading>

                {/* Company */}
                <Text className="text-sm font-semibold text-gray-500 mb-8 uppercase tracking-wide">
                  {caseStudy.company}
                </Text>

                {/* Description & Full Story - Uniform Typography */}
                <div className="space-y-4">
                  <Text size="lg" className="text-gray-700 leading-8">
                    {caseStudy.description}
                  </Text>

                  {/* Full Story */}
                  {caseStudy.fullStory && (
                    <>
                      <div className="space-y-4">
                        {caseStudy.fullStory.split('\n\n').map((paragraph, index) => (
                          <Text key={index} size="lg" className="text-gray-700 leading-8">
                            {paragraph}
                          </Text>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {calculatorLink && caseStudy.fundingType && (
                  <div className="mt-8 border-t border-gray-200 pt-6">
                    <Link
                      href={calculatorLink.href}
                      onClick={() =>
                        trackEvent('funding_calculator_click', {
                          calculator: calculatorLink.calculator,
                          funding_type: caseStudy.fundingType ?? '',
                        })
                      }
                      className="inline-flex items-center gap-1 font-semibold text-olive-900 underline underline-offset-4 decoration-gold-500 hover:text-gold-500 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 focus-visible:ring-offset-2 rounded-sm"
                    >
                      See what a funding like this could look like for you
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                    <Text className="mt-2 text-sm text-gray-500">
                      Example numbers based on a {caseStudy.amount} funding. Illustrative only, not this client&apos;s terms.
                    </Text>
                  </div>
                )}

                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
