export interface SampleProgram {
  id: string;
  name: string;
  description: string;
  category: 'Basics' | 'Control Flow' | 'Optimization' | 'Errors';
  code: string;
}

export const SAMPLE_PROGRAMS: SampleProgram[] = [
  {
    id: 'hello-world',
    name: 'Sample 1: Hello World',
    description: 'Basic C program with #include <stdio.h>, printf output, and return 0.',
    category: 'Basics',
    code: `#include <stdio.h>
int main() {
    printf("Hello World");
    return 0;
}`,
  },
  {
    id: 'addition',
    name: 'Sample 2: Addition',
    description: 'Variable declarations, initialization, and arithmetic addition.',
    category: 'Basics',
    code: `int main() {
    int a = 10;
    int b = 20;
    int sum = a + b;
    return 0;
}`,
  },
  {
    id: 'conditional',
    name: 'Sample 3: Conditional Statement',
    description: 'Demonstrates if-condition branching and TAC conditional jumps.',
    category: 'Control Flow',
    code: `int main() {
    int a = 10;
    if (a > 5) {
        a = a + 1;
    }
    return 0;
}`,
  },
  {
    id: 'loop',
    name: 'Sample 4: Loop',
    description: 'Demonstrates a for-loop with label generation and loop jumps.',
    category: 'Control Flow',
    code: `int main() {
    int i;
    for (i = 0; i < 5; i++) {
        i = i + 1;
    }
    return 0;
}`,
  },
  {
    id: 'error-demo',
    name: 'Sample 5: Error Demonstration',
    description: 'Contains a missing semicolon and an undeclared variable for error detection.',
    category: 'Errors',
    code: `int main() {
    int a = 10
    int b = 20;
    c = a + b;
    return 0;
}`,
  },
  {
    id: 'optimization-showcase',
    name: 'Sample 6: Optimization Showcase',
    description: 'Demonstrates constant folding, constant propagation, algebraic simplification, CSE, and dead code elimination.',
    category: 'Optimization',
    code: `#include <stdio.h>
int main() {
    int x = 10 + 20;
    int y = x + 5;
    int z = y * 1 + 0;
    int unused = 99 * 0;
    int sum1 = x + y;
    int sum2 = x + y;
    printf("Result: %d\\n", z + sum2);
    return 0;
}`,
  },
];
