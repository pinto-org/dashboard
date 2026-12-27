import React from "react";
import Link from 'next/link';
import { chainId } from '../../lib/provider';
import { BASE } from '../../lib/baseProvider';

const Page : React.FC<{
  children: React.ReactNode;
  rightHeader?: React.ReactNode;
}> = ({
  children,
  rightHeader
}) => {
  return (
    <div className="bg-gray-900 h-screen text-white flex flex-col">
      <div className="px-2 py-2 border-b border-gray-800 w-full flex flex-row items-center justify-between">
      <div className="flex flex-row items-center space-x-4">
        <div><Link href="/">Protocol</Link></div>
        <div><Link href="/infra">Subgraphs</Link></div>
        <div><Link href="/storage">Contract Storage</Link></div>
      </div>
        <div className="flex flex-row items-center space-x-1 cursor">
          {rightHeader}
        </div>
      </div>
      <div className="h-full overflow-scroll flex flex-row space-x-4 p-4 relative">
        {children}
      </div>
      <div className="px-2 py-2 border-t text-sm text-gray-600 border-gray-800 w-full">
        {chainId === BASE.chainId ? 'Base' : `Chain ${chainId}`}
      </div>
    </div>
  )
}

export default Page;