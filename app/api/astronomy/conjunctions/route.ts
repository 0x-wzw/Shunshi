import { NextResponse } from 'next/server';
import {
    findOrbitalResonance,
    findAllResonances,
    calculateGreatConjunction,
    calculateLunarPhases,
    calculatePrecession,
    calculateNutation,
    calculateCosmicElementBalance,
    calculateSynodicCycles,
    calculateAspects,
} from '@/lib/celestial/astronomy';

/**
 * GET /api/astronomy/conjunctions
 * Calculate great conjunctions (Jupiter-Saturn)
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const type = searchParams.get('type') || 'great';
        const count = parseInt(searchParams.get('count') || '10');
        
        if (type === 'great') {
            const conjunctions = calculateGreatConjunction(new Date(), count);
            return NextResponse.json({
                success: true,
                data: conjunctions
            });
        }
        
        return NextResponse.json(
            { success: false, error: 'Invalid conjunction type' },
            { status: 400 }
        );
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Failed to calculate conjunctions' },
            { status: 500 }
        );
    }
}
