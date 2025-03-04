import React, { useState } from 'react'
    import TopNavigationBar from './components/TopNavigationBar'
    import RightPanel from './components/RightPanel'
    import MainContentArea from './components/MainContentArea'

    function App() {
      const [currentStep, setCurrentStep] = useState(1)
      const [completedSteps, setCompletedSteps] = useState<number[]>([])

      const handleStepClick = (step: number) => {
        if (step === 1 || completedSteps.includes(step - 1)) {
          setCurrentStep(step)
        }
      }

      const handleCompleteStep = (step: number) => {
        if (!completedSteps.includes(step)) {
          setCompletedSteps([...completedSteps, step])
        }
        //For demonstration purposes let move to the next step automatically
        if (step < 5) {
          setCurrentStep(step + 1)
        }
      }

      return (
        <div className="flex h-screen bg-gray-100">
          <div className="flex-1 flex flex-col overflow-hidden">
            <TopNavigationBar
              currentStep={currentStep}
              onStepClick={handleStepClick}
              completedSteps={completedSteps}
            />
            <div className="flex flex-1 overflow-hidden">
              <MainContentArea
                currentStep={currentStep}
                onCompleteStep={handleCompleteStep}
              />
              <RightPanel currentStep={currentStep} />
            </div>
          </div>
        </div>
      )
    }

    export default App
