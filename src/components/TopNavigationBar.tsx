import React, { useState } from 'react'
import {
  Map,
  Cpu,
  Zap,
  TrendingUp,
  Calculator,
  FilePlus,
  Save,
  FolderOpen,
  Info,
} from 'lucide-react'

interface TopNavigationBarProps {
  currentStep: number
  onStepClick: (step: number) => void
  completedSteps: number[]
}

const TopNavigationBar: React.FC<TopNavigationBarProps> = ({
  currentStep,
  onStepClick,
  completedSteps,
}) => {
  const steps = [
    { id: 1, number: 1, label: 'Map', icon: <Map size={16} /> },
    { id: 2, number: 2, label: 'Equipment', icon: <Cpu size={16} /> },
    { id: 3, number: 3, label: 'Capacity', icon: <Zap size={16} /> },
    { id: 4, number: 4, label: 'Production', icon: <TrendingUp size={16} /> },
    { id: 5, number: 5, label: 'Financial', icon: <Calculator size={16} /> },
  ]

  const [projectName, setProjectName] = useState('My Project') // Example project name

  return (
    <nav className="bg-white p-4 shadow-md">
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            title="New Project"
            className="group bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded relative overflow-hidden"
          >
            <FilePlus size={16} className="inline mr-2" />
          </button>
          <button
            title="Save"
            className="group bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded relative overflow-hidden"
          >
            <Save size={16} className="inline mr-2" />
          </button>
          <button
            title="Load"
            className="group bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded relative overflow-hidden"
          >
            <FolderOpen size={16} className="inline mr-2" />
          </button>
          <span
            title="Project Info"
            className="flex items-center bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded relative overflow-hidden max-w-48 truncate"
          >
            {projectName}
            <Info size={16} className="inline ml-2" />
          </span>
        </div>
        <div className="flex items-center space-x-4">
          {steps.map((step) => (
            <button
              key={step.id}
              onClick={() => onStepClick(step.id)}
              className={`flex items-center px-4 py-2 rounded-md transition-colors duration-200 ${
                currentStep === step.id
                  ? 'bg-blue-600 text-white'
                  : completedSteps.includes(step.id)
                  ? 'bg-blue-100 text-blue-600 hover:bg-blue-200'
                  : 'text-gray-500 cursor-not-allowed'
              }`}
              disabled={
                !(currentStep === step.id || completedSteps.includes(step.id))
              }
            >
              <span className="mr-2 text-xs font-bold text-gray-500">
                {step.number}
              </span>
              {step.icon}
              <span className="ml-2">{step.label}</span>
            </button>
          ))}
        </div>
      </div>
    </nav>
  )
}

export default TopNavigationBar
